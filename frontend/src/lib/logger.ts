// logger.ts
// Centralized logging utility - only logs in development

const isDev = import.meta.env.DEV;

export const logger = {
  error: (...args: unknown[]) => {
    if (isDev) {
      console.error('[Kaixa]', ...args);
    }
  },
  warn: (...args: unknown[]) => {
    if (isDev) {
      console.warn('[Kaixa]', ...args);
    }
  },
  info: (...args: unknown[]) => {
    if (isDev) {
      console.log('[Kaixa]', ...args);
    }
  },
  debug: (...args: unknown[]) => {
    if (isDev) {
      console.debug('[Kaixa]', ...args);
    }
  },
};

export default logger;
