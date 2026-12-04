export type Styles = { [key: string]: string };

export interface UntrustedMessage {
  action: string;
  origin: string;
}

export interface PaymentFormConfig {
  url: string;
  styles?: Styles;
  className?: string;
  title?: string;
  renderScaPopup?: boolean;
  onLoad?: () => void;
  onCardDataFulfilled?: () => void;
  onFormErrors?: () => void;
  onFormSubmitted?: () => void;
  onResize?: (data: { height: number }) => void;
  onPaymentFailed?: (data: { error?: string }) => void;
  onPaymentSuccessful?: () => void;
  onScaRequired?: (data: { src: string }) => void;
  onScaLoaded?: () => void;
  onScaClosed?: () => void;
  onScaCompleted?: () => void;
  onSynchronizationPollingStarted?: () => void;
  onUntrustedMessage?: (message: UntrustedMessage) => void;
}

export interface MountOptions {
  hidden?: boolean;
}

export interface PaymentFormMountResult {
  submitForm: () => void;
  setPermissionValue: (value: boolean) => void;
  unbind: () => void;
  destroy: () => void;
}

export interface PaymentFormResult {
  mount: (domId: string, options?: MountOptions) => PaymentFormMountResult;
}
