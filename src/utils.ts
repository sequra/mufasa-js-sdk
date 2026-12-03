import { Styles } from './types';

export const createElement = (tagName: string, properties: { [key: string]: string }): HTMLElement => {
  const element = document.createElement(tagName);
  for (const property in properties) {
    element.setAttribute(property, properties[property]);
  }
  return element;
};

export const setElementStyles = (element: HTMLElement, styles: Styles): void => {
  for (const [key, value] of Object.entries(styles)) {
    element.style.setProperty(
      key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`),
      value,
    );
  }
};

export const parseMessage = (data: unknown): { action?: unknown; [key: string]: unknown } | undefined => {
  if (typeof data !== 'string') return undefined;
  try {
    const parsed = JSON.parse(data);
    return parsed && typeof parsed === 'object' ? parsed : undefined;
  } catch {
    return undefined;
  }
};
