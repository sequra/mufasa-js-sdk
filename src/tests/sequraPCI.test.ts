import SequraPCI from '../sequraPCI';
import { PaymentFormConfig, PaymentFormMountResult } from '../types';

const FORM_URL = 'https://pci.sequra.example/forms/abc';
const FORM_ORIGIN = 'https://pci.sequra.example';
const SCA_URL = 'https://acs.bank.example/challenge?id=1';
const SCA_ORIGIN = 'https://acs.bank.example';
const ATTACKER_ORIGIN = 'https://attacker.example';

const formIframe = () => document.getElementById('mufasa-iframe') as HTMLIFrameElement;
const scaIframe = () => document.getElementById('iframe-3ds-autentication') as HTMLIFrameElement | null;

const send = (data: unknown, { origin, source }: { origin: string; source?: Window | null }) =>
  window.dispatchEvent(
    new MessageEvent('message', {
      data: typeof data === 'string' ? data : JSON.stringify(data),
      origin,
      source: source ?? null,
    }),
  );

const fromForm = (data: unknown) => send(data, { origin: FORM_ORIGIN, source: formIframe().contentWindow });
const fromAttacker = (data: unknown) => send(data, { origin: ATTACKER_ORIGIN, source: window });

describe('SequraPCI.paymentForm', () => {
  let form: PaymentFormMountResult | undefined;

  const mount = (config: Partial<PaymentFormConfig> = {}, options = {}) => {
    form = SequraPCI.paymentForm({ url: FORM_URL, ...config }).mount('card-form', options);
    return form;
  };

  const postedToForm = () => jest.spyOn(formIframe().contentWindow as Window, 'postMessage');

  beforeEach(() => {
    document.body.innerHTML = "<div id='card-form'></div>";
  });

  afterEach(() => {
    form?.destroy();
    form = undefined;
  });

  describe('mounting', () => {
    test('mounts the form iframe with the given url and an accessible title', () => {
      mount();
      expect(formIframe()).toHaveAttribute('src', FORM_URL);
      expect(formIframe()).toHaveAttribute('title', 'Payment form');
      expect(document.getElementById('card-form')).toContainElement(formIframe());
    });

    test('uses the given title', () => {
      mount({ title: 'Formulario de pago' });
      expect(formIframe()).toHaveAttribute('title', 'Formulario de pago');
    });

    test('hides the iframe off screen for token forms', () => {
      mount({}, { hidden: true });
      expect(formIframe()).toHaveStyle({ position: 'absolute', height: '0px', left: '-999px', opacity: '0' });
    });

    test('applies custom styles and class name', () => {
      mount({ styles: { height: '111px', borderColor: 'blue' }, className: 'my-class' });
      expect(formIframe().style.getPropertyValue('height')).toEqual('111px');
      expect(formIframe().style.getPropertyValue('border-color')).toEqual('blue');
      expect(formIframe().className).toEqual('my-class');
    });

    test('throws when the container does not exist', () => {
      expect(() => SequraPCI.paymentForm({ url: FORM_URL }).mount('missing')).toThrow('missing');
    });
  });

  describe('messages from the form iframe', () => {
    test.each([
      ['Sequra.form_loaded', 'onLoad'],
      ['Sequra.card_data_fulfilled', 'onCardDataFulfilled'],
      ['Sequra.invalid_form', 'onFormErrors'],
      ['Sequra.mufasa_submitted', 'onFormSubmitted'],
      ['Sequra.payment_successful', 'onPaymentSuccessful'],
    ])('%s calls %s', (action, callbackName) => {
      const callback = jest.fn();
      mount({ [callbackName]: callback });
      fromForm({ action });
      expect(callback).toHaveBeenCalledTimes(1);
    });

    test('Sequra.payment_failed passes the error', () => {
      const onPaymentFailed = jest.fn();
      mount({ onPaymentFailed });
      fromForm({ action: 'Sequra.payment_failed', error: 'authentication' });
      expect(onPaymentFailed).toHaveBeenCalledWith({ error: 'authentication' });
    });

    test('Sequra.mufasa_resized resizes the iframe and reports the height', () => {
      const onResize = jest.fn();
      mount({ onResize });
      fromForm({ action: 'Sequra.mufasa_resized', height: '420' });
      expect(formIframe().style.getPropertyValue('height')).toEqual('420px');
      expect(onResize).toHaveBeenCalledWith({ height: 420 });
    });

    test('accepts messages from the form origin even when the source window differs', () => {
      const onLoad = jest.fn();
      mount({ onLoad });
      send({ action: 'Sequra.form_loaded' }, { origin: FORM_ORIGIN, source: null });
      expect(onLoad).toHaveBeenCalledTimes(1);
    });

    test('ignores data that is not a JSON action', () => {
      const onUntrustedMessage = jest.fn();
      const onLoad = jest.fn();
      mount({ onLoad, onUntrustedMessage });
      fromForm('not json');
      fromForm({ foo: 'bar' });
      send({ some: 'other library' }, { origin: ATTACKER_ORIGIN });
      expect(onLoad).not.toHaveBeenCalled();
      expect(onUntrustedMessage).not.toHaveBeenCalled();
    });
  });

  describe('messages from untrusted windows', () => {
    test('are ignored and reported', () => {
      const onPaymentSuccessful = jest.fn();
      const onUntrustedMessage = jest.fn();
      mount({ onPaymentSuccessful, onUntrustedMessage });
      fromAttacker({ action: 'Sequra.payment_successful' });
      expect(onPaymentSuccessful).not.toHaveBeenCalled();
      expect(onUntrustedMessage).toHaveBeenCalledWith({
        action: 'Sequra.payment_successful',
        origin: ATTACKER_ORIGIN,
      });
    });

    test('cannot open a 3DS popup', () => {
      const onScaRequired = jest.fn();
      mount({ onScaRequired });
      fromAttacker({ action: 'Sequra.3ds_authentication', src: 'https://phishing.example' });
      expect(scaIframe()).toBeNull();
      expect(onScaRequired).not.toHaveBeenCalled();
    });

    test('cannot send challenge messages when no challenge is open', () => {
      const onScaClosed = jest.fn();
      mount({ onScaClosed });
      send({ action: 'Sequra.3ds_authentication_closed' }, { origin: SCA_ORIGIN });
      expect(onScaClosed).not.toHaveBeenCalled();
    });
  });

  describe('3DS challenge rendered by the SDK', () => {
    test('opens a hidden popup with the challenge url and reports it', () => {
      const onScaRequired = jest.fn();
      mount({ onScaRequired });
      fromForm({ action: 'Sequra.3ds_authentication', src: SCA_URL });
      expect(scaIframe()).toHaveAttribute('src', SCA_URL);
      expect(scaIframe()).toHaveStyle({ visibility: 'hidden' });
      expect(onScaRequired).toHaveBeenCalledWith({ src: SCA_URL });
    });

    test('rejects a challenge url that is not http(s)', () => {
      const onScaRequired = jest.fn();
      const onUntrustedMessage = jest.fn();
      mount({ onScaRequired, onUntrustedMessage });
      fromForm({ action: 'Sequra.3ds_authentication', src: 'javascript:alert(1)' });
      expect(scaIframe()).toBeNull();
      expect(onScaRequired).not.toHaveBeenCalled();
      expect(onUntrustedMessage).toHaveBeenCalledWith({ action: 'Sequra.3ds_authentication', origin: FORM_ORIGIN });
    });

    test('reveals the popup when the challenge window reports it loaded', () => {
      const onScaLoaded = jest.fn();
      mount({ onScaLoaded });
      fromForm({ action: 'Sequra.3ds_authentication', src: SCA_URL });
      send({ action: 'Sequra.3ds_authentication_loaded' }, { origin: SCA_ORIGIN });
      expect(scaIframe()).toHaveStyle({ visibility: 'visible' });
      expect(onScaLoaded).toHaveBeenCalledTimes(1);
    });

    test('accepts challenge messages from the popup window itself', () => {
      const onScaLoaded = jest.fn();
      mount({ onScaLoaded });
      fromForm({ action: 'Sequra.3ds_authentication', src: SCA_URL });
      send({ action: 'Sequra.3ds_authentication_loaded' }, { origin: 'null', source: scaIframe()?.contentWindow });
      expect(onScaLoaded).toHaveBeenCalledTimes(1);
    });

    test('does not let the challenge window send form messages', () => {
      const onPaymentSuccessful = jest.fn();
      const onUntrustedMessage = jest.fn();
      mount({ onPaymentSuccessful, onUntrustedMessage });
      fromForm({ action: 'Sequra.3ds_authentication', src: SCA_URL });
      send({ action: 'Sequra.payment_successful' }, { origin: SCA_ORIGIN });
      expect(onPaymentSuccessful).not.toHaveBeenCalled();
      expect(onUntrustedMessage).toHaveBeenCalledWith({ action: 'Sequra.payment_successful', origin: SCA_ORIGIN });
    });

    test.each([
      ['Sequra.3ds_authentication_closed', 'onScaClosed'],
      ['Sequra.new_form_fields', 'onScaCompleted'],
      ['Sequra.start_synchronization_polling', 'onSynchronizationPollingStarted'],
    ])('%s closes the popup, forwards the message to the form and calls %s', (action, callbackName) => {
      const callback = jest.fn();
      mount({ [callbackName]: callback });
      const postMessage = postedToForm();
      fromForm({ action: 'Sequra.3ds_authentication', src: SCA_URL });
      const message = { action, message: { synchronizationPollingUrl: 'https://x.example' } };
      send(message, { origin: SCA_ORIGIN });
      expect(scaIframe()).toBeNull();
      expect(postMessage).toHaveBeenCalledWith(JSON.stringify(message), FORM_ORIGIN);
      expect(callback).toHaveBeenCalledTimes(1);
    });

    test('stops trusting the challenge origin once the challenge is over', () => {
      const onScaClosed = jest.fn();
      mount({ onScaClosed });
      fromForm({ action: 'Sequra.3ds_authentication', src: SCA_URL });
      send({ action: 'Sequra.new_form_fields' }, { origin: SCA_ORIGIN });
      send({ action: 'Sequra.3ds_authentication_closed' }, { origin: SCA_ORIGIN });
      expect(onScaClosed).not.toHaveBeenCalled();
    });

    test.each(['Sequra.payment_successful', 'Sequra.payment_failed'])('%s closes an open popup', (action) => {
      mount();
      fromForm({ action: 'Sequra.3ds_authentication', src: SCA_URL });
      fromForm({ action, error: 'authentication' });
      expect(scaIframe()).toBeNull();
    });

    test('payment failure stops trusting the challenge origin', () => {
      const onScaClosed = jest.fn();
      mount({ onScaClosed });
      fromForm({ action: 'Sequra.3ds_authentication', src: SCA_URL });
      fromForm({ action: 'Sequra.payment_failed', error: 'authentication' });
      send({ action: 'Sequra.3ds_authentication_closed' }, { origin: SCA_ORIGIN });
      expect(onScaClosed).not.toHaveBeenCalled();
    });
  });

  describe('3DS challenge rendered by the host', () => {
    test('does not render a popup but reports the challenge url', () => {
      const onScaRequired = jest.fn();
      mount({ renderScaPopup: false, onScaRequired });
      fromForm({ action: 'Sequra.3ds_authentication', src: SCA_URL });
      expect(scaIframe()).toBeNull();
      expect(onScaRequired).toHaveBeenCalledWith({ src: SCA_URL });
    });

    test('trusts challenge messages from the challenge origin', () => {
      const onScaClosed = jest.fn();
      mount({ renderScaPopup: false, onScaClosed });
      const postMessage = postedToForm();
      fromForm({ action: 'Sequra.3ds_authentication', src: SCA_URL });
      send({ action: 'Sequra.3ds_authentication_closed' }, { origin: SCA_ORIGIN });
      expect(onScaClosed).toHaveBeenCalledTimes(1);
      expect(postMessage).toHaveBeenCalledWith(
        JSON.stringify({ action: 'Sequra.3ds_authentication_closed' }),
        FORM_ORIGIN,
      );
    });
  });

  describe('actions', () => {
    test('submitForm posts only to the form origin', () => {
      mount();
      const postMessage = postedToForm();
      form?.submitForm();
      expect(postMessage).toHaveBeenCalledWith(JSON.stringify({ action: 'Sequra.iframe_submit' }), FORM_ORIGIN);
    });

    test('setPermissionValue posts only to the form origin', () => {
      mount();
      const postMessage = postedToForm();
      form?.setPermissionValue(true);
      expect(postMessage).toHaveBeenCalledWith(
        JSON.stringify({ action: 'Sequra.set_permission_value', permission_value: true }),
        FORM_ORIGIN,
      );
    });

    test('posts nothing when the form url has no origin', () => {
      form = SequraPCI.paymentForm({ url: 'not a url' }).mount('card-form');
      const postMessage = postedToForm();
      form.submitForm();
      expect(postMessage).not.toHaveBeenCalled();
    });

    test('unbind stops listening to messages', () => {
      const onFormSubmitted = jest.fn();
      mount({ onFormSubmitted });
      form?.unbind();
      fromForm({ action: 'Sequra.mufasa_submitted' });
      expect(onFormSubmitted).not.toHaveBeenCalled();
    });

    test('destroy removes the form, the popup and the listener', () => {
      const onFormSubmitted = jest.fn();
      mount({ onFormSubmitted });
      const formWindow = formIframe().contentWindow;
      fromForm({ action: 'Sequra.3ds_authentication', src: SCA_URL });
      form?.destroy();
      send({ action: 'Sequra.mufasa_submitted' }, { origin: FORM_ORIGIN, source: formWindow });
      expect(document.getElementById('mufasa-iframe')).toBeNull();
      expect(scaIframe()).toBeNull();
      expect(onFormSubmitted).not.toHaveBeenCalled();
    });
  });
});
