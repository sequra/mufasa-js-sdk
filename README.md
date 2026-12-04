# Sequra PCI card form integration library

## 📖 Overview 📖
This library allows to integrate a card payment form

### ⚙️ Components summary ⚙️
> Main components for this service or links to the docs explaining them.

### 📊 Observability and dashboards 📊
> Links to the Grafana business and tech related dashboards.

### 🔌 System dependencies 🔌
> DB engine, cache tooling, job queues, cache servers, search engines, etc.

## 👩‍💻 Development environment instructions 👩‍💻
> How to get your local environment ready to start working.

### 🚧 How to run the test suite 🚧
> How to run the tests

## 🚀 Use instructions 🚀

### API

#### Config initialization

```javascript
  SequraPCI.paymentForm({
    url: "https://sequra-provided-url-to-pci-env",
    title: "Payment form",
    styles: { marginBottom: "10px" },
    className: 'my-class',
    renderScaPopup: true,
    onLoad:                          () => { ... },
    onCardDataFulfilled:             () => { ... },
    onFormErrors:                    () => { ... },
    onFormSubmitted:                 () => { ... },
    onResize:                        ({ height }) => { ... },
    onPaymentFailed:                 ({ error }) => { ... },
    onPaymentSuccessful:             () => { ... },
    onScaRequired:                   ({ src }) => { ... },
    onScaLoaded:                     () => { ... },
    onScaClosed:                     () => { ... },
    onScaCompleted:                  () => { ... },
    onSynchronizationPollingStarted: () => { ... },
    onUntrustedMessage:              ({ action, origin }) => { ... },
  })
```

Notes:
  1. The `url` param is mandatory and it must be the url provided by the SeQura API.
  2. Any other param is optional.

#### Callbacks description

| callback                        | description                                                                                                                                          |
|---------------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------|
| onLoad                          | Called when the card form has loaded.                                                                                                                |
| onCardDataFulfilled             | Called when all the fields in the card form are filled. Useful if the pay button is outside the PCI iframe and want to control the enabled property. |
| onFormErrors                    | Called when the form has errors.                                                                                                                     |
| onFormSubmitted                 | Called when the form has been submitted.                                                                                                             |
| onResize                        | Called when the card form changes its height. The iframe is resized by the library; the new height is passed for information.                      |
| onPaymentFailed                 | Called when a payment has failed. It includes the error type as a parameter.                                                                         |
| onPaymentSuccessful             | Called when a payment has succeeded.                                                                                                                 |
| onScaRequired                   | Called when the payment requires a SCA (3DS) challenge. It includes the challenge url.                                                               |
| onScaLoaded                     | Called when the SCA challenge has been loaded.                                                                                                       |
| onScaClosed                     | Called when the shopper closed the SCA challenge.                                                                                                    |
| onScaCompleted                  | Called when the SCA challenge finished and the card form continues with the payment.                                                                 |
| onSynchronizationPollingStarted | Called when the SCA challenge finished and the payment result will be known asynchronously.                                                          |
| onUntrustedMessage              | Called when a SeQura message arrives from a window that is neither the card form nor the open SCA challenge. The message is ignored.                 |

#### Security

The library only acts on messages whose sender is the card form iframe or comes from the card form origin. While a SCA
challenge is open, the challenge window (the popup iframe or the challenge url origin) is also trusted, but only for the
challenge messages (`Sequra.3ds_authentication_loaded`, `Sequra.3ds_authentication_closed`, `Sequra.new_form_fields`
and `Sequra.start_synchronization_polling`). Any other SeQura message is ignored and reported through `onUntrustedMessage`.
Messages to the card form are only posted to its origin, and a SCA challenge url must be `http(s)`.

#### SCA challenge rendered by the host page

By default the library renders the SCA challenge in a full screen iframe. Pass `renderScaPopup: false` to render it
yourself: `onScaRequired` receives the challenge `src`, and `onScaClosed`, `onScaCompleted`,
`onSynchronizationPollingStarted`, `onPaymentSuccessful` and `onPaymentFailed` tell you when to remove it. The library still forwards the
challenge messages to the card form.

#### Mounting

Once the payment form has been initialized, it has to be mounted in the DOM, for example, inside a given `div` container:
```html
<div id="card_form"></div>
```

```javascript
SequraPCI.paymentForm({ ... }).mount("card_form")
```

For payments with a reused card, the card form should not be shown, then the mount should receive a `hidden` param.

```javascript
SequraPCI.paymentForm({ ... }).mount("card_form", { hidden: true })
```

Note: in this case (payments with a token form), the iframe is auto submitted when is loaded.

#### Customization

You can pass custom styles that will override base styles defined for the iframe container:

```javascript
SequraPCI.paymentForm({ styles: { width: "300px" }, ...otherProps }).mount("card_form")
```

A specific css class can also be passed to customize the iframe with css rules defined in the host html.

```javascript
SequraPCI.paymentForm({ className: 'payment-form', ...otherProps }).mount("card_form")
```

#### Actions

Given a mounted card form iframe:
```javascript
const paymentForm = SequraPCI.paymentForm({ ... }).mount("card_form")
```

You can programmatically submit the form:
```javascript
paymentForm.submitForm()
```

You can programmatically check/uncheck the permissions checkbox:
```javascript
paymentForm.setPermissionValue(true)  // checked
paymentForm.setPermissionValue(false) // unchecked
```

You can stop listening for the iframe messages:
```javascript
paymentForm.unbind()
```

You can remove the card form, any open SCA challenge and the listeners (for example when a component unmounts):
```javascript
paymentForm.destroy()
```

#### Upgrading from 1.x

- `onScaRequired` now receives `{ src }`.
- Messages from windows other than the card form or the open SCA challenge are ignored.
- The SCA popup no longer relies on a `hidden` css class of the host page.
- The library ships its TypeScript types (`import SequraPCI, { PaymentFormConfig } from "@sequra/mufasa-js-sdk"`).
- `require("@sequra/mufasa-js-sdk")` returns the module, so CommonJS code reads `.default`.
- Internet Explorer is not supported anymore.

### Browser usage

```html
<script
  type="text/javascript"
  src="https://mufasa.sequracdn.com/v1.2.2/sequra-pci.js"
  integrity="sha384-rEujQrBtgDq88sDwTHhsVHHYfyqxP6luE1GbBeTKkJ5EBTIFVkCfTValLYhGr/Sl"
  crossorigin="anonymous">
</script>
```
This will expose the `SequraPCI` global var.

### NPM package usage

Create a `.npmrc` file with the following contents:

```bash
@sequra:registry=https://npm.pkg.github.com
//npm.pkg.github.com/:_authToken=${GITHUB_TOKEN}
```

Then, you can add it to your `package.json`:

```bash
yarn add @sequra/mufasa-js-sdk
```
```javascript
import SequraPCI from "@sequra/mufasa-js-sdk"; // es6 native
const SequraPCI = require("@sequra/mufasa-js-sdk").default; // commonjs
```
