import { openScaPopup, ScaPopup } from './scaPopup';
import { isHttpUrl, originOf } from './origin';
import { createElement, parseMessage, setElementStyles } from './utils';
import { MountOptions, PaymentFormConfig, PaymentFormMountResult, PaymentFormResult } from './types';

const noop = (): void => undefined;

const baseStyles = {
  height: '340px',
  borderWidth: '0px',
  border: 'none',
  maxWidth: '360px',
  width: '100%',
  minWidth: '200px',
};

const hiddenStyles = {
  position: 'absolute',
  height: '0px',
  left: '-999px',
  overflow: 'hidden',
  opacity: '0',
};

const SCA_WINDOW_ACTIONS = [
  'Sequra.3ds_authentication_loaded',
  'Sequra.3ds_authentication_closed',
  'Sequra.new_form_fields',
  'Sequra.start_synchronization_polling',
];

const paymentForm = ({
  url,
  styles = {},
  className,
  title = 'Payment form',
  renderScaPopup = true,
  onLoad = noop,
  onCardDataFulfilled = noop,
  onFormErrors = noop,
  onFormSubmitted = noop,
  onResize = noop,
  onPaymentFailed = noop,
  onPaymentSuccessful = noop,
  onScaRequired = noop,
  onScaLoaded = noop,
  onScaClosed = noop,
  onScaCompleted = noop,
  onSynchronizationPollingStarted = noop,
  onUntrustedMessage = noop,
}: PaymentFormConfig): PaymentFormResult => {
  const formOrigin = originOf(url);

  const mount = (domId: string, { hidden = false }: MountOptions = {}): PaymentFormMountResult => {
    const container = document.getElementById(domId);
    if (!container) {
      throw new Error(`SequraPCI: no element with id "${domId}" to mount the payment form`);
    }

    let scaOrigin: string | undefined;
    let scaPopup: ScaPopup | undefined;

    const formIframe = <HTMLIFrameElement>createElement('iframe', {
      id: 'mufasa-iframe',
      name: 'mufasa-iframe',
      title,
    });
    setElementStyles(formIframe, { ...baseStyles, ...styles, ...(hidden ? hiddenStyles : {}) });
    if (className) {
      formIframe.className = className;
    }

    const postToForm = (message: unknown) => {
      if (!formOrigin) return;
      formIframe.contentWindow?.postMessage(JSON.stringify(message), formOrigin);
    };

    const closeChallenge = () => {
      scaOrigin = undefined;
      scaPopup?.remove();
      scaPopup = undefined;
    };

    const isFromForm = (event: MessageEvent) =>
      event.source === formIframe.contentWindow || (formOrigin !== undefined && event.origin === formOrigin);

    const isFromOpenChallenge = (event: MessageEvent, action: string) =>
      scaOrigin !== undefined &&
      SCA_WINDOW_ACTIONS.includes(action) &&
      (event.source === scaPopup?.frame.contentWindow || event.origin === scaOrigin);

    const openChallenge = (src: unknown, event: MessageEvent) => {
      if (!isHttpUrl(src)) {
        onUntrustedMessage({ action: 'Sequra.3ds_authentication', origin: event.origin });
        return;
      }
      closeChallenge();
      scaOrigin = originOf(src);
      if (renderScaPopup) {
        scaPopup = openScaPopup(src);
      }
      onScaRequired({ src });
    };

    const handleMessage = (event: MessageEvent) => {
      const message = parseMessage(event.data);
      if (!message || typeof message.action !== 'string') return;
      const { action } = message;

      if (!isFromForm(event) && !isFromOpenChallenge(event, action)) {
        if (action.startsWith('Sequra.')) {
          onUntrustedMessage({ action, origin: event.origin });
        }
        return;
      }

      switch (action) {
        case 'Sequra.form_loaded':
          onLoad();
          break;
        case 'Sequra.card_data_fulfilled':
          onCardDataFulfilled();
          break;
        case 'Sequra.invalid_form':
          onFormErrors();
          break;
        case 'Sequra.mufasa_submitted':
          onFormSubmitted();
          break;
        case 'Sequra.mufasa_resized': {
          const height = Number(message.height);
          if (Number.isFinite(height)) {
            setElementStyles(formIframe, { height: `${height}px` });
            onResize({ height });
          }
          break;
        }
        case 'Sequra.payment_failed':
          closeChallenge();
          onPaymentFailed({ error: typeof message.error === 'string' ? message.error : undefined });
          break;
        case 'Sequra.payment_successful':
          closeChallenge();
          onPaymentSuccessful();
          break;
        case 'Sequra.3ds_authentication':
          openChallenge(message.src, event);
          break;
        case 'Sequra.3ds_authentication_loaded':
          scaPopup?.reveal();
          postToForm(message);
          onScaLoaded();
          break;
        case 'Sequra.3ds_authentication_closed':
          closeChallenge();
          postToForm(message);
          onScaClosed();
          break;
        case 'Sequra.new_form_fields':
          closeChallenge();
          postToForm(message);
          onScaCompleted();
          break;
        case 'Sequra.start_synchronization_polling':
          closeChallenge();
          postToForm(message);
          onSynchronizationPollingStarted();
          break;
      }
    };

    window.addEventListener('message', handleMessage, false);
    container.appendChild(formIframe);
    formIframe.setAttribute('src', url);

    const unbind = () => window.removeEventListener('message', handleMessage, false);

    return {
      submitForm: () => postToForm({ action: 'Sequra.iframe_submit' }),
      setPermissionValue: (value: boolean) =>
        postToForm({ action: 'Sequra.set_permission_value', permission_value: value }),
      unbind,
      destroy: () => {
        unbind();
        closeChallenge();
        formIframe.remove();
      },
    };
  };

  return { mount };
};

export default paymentForm;
