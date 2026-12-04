import { createElement } from './utils';

export interface ScaPopup {
  frame: HTMLIFrameElement;
  reveal: () => void;
  remove: () => void;
}

export const openScaPopup = (src: string): ScaPopup => {
  const wrapper = createElement('div', {
    id: 'iframe-3ds-autentication-wrapper',
    style: 'display:block;position:fixed;z-index:2147483647;top:0;left:0;right:0;bottom:0;',
  });
  const frame = <HTMLIFrameElement>createElement('iframe', {
    id: 'iframe-3ds-autentication',
    title: '3DS authentication',
    src,
    frameborder: '0',
    allowtransparency: 'true',
    scrolling: 'no',
    style: 'visibility:hidden;border-width:0px;position:absolute;left:0px;top:0px;height:100%;width:100%;',
  });
  wrapper.appendChild(frame);
  document.body.appendChild(wrapper);

  return {
    frame,
    reveal: () => frame.style.setProperty('visibility', 'visible'),
    remove: () => wrapper.remove(),
  };
};
