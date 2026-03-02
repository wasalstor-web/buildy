type LogLevel = 'error' | 'warn' | 'info' | 'debug';

interface ServerLogger {
  error: (...messages: any[]) => void;
  warn: (...messages: any[]) => void;
  info: (...messages: any[]) => void;
  debug: (...messages: any[]) => void;
}

const isProduction = typeof process !== 'undefined' && process.env.NODE_ENV === 'production';

function formatMessage(module: string, level: LogLevel, messages: any[]): string {
  const msg = messages.map((m) => (typeof m === 'string' ? m : JSON.stringify(m))).join(' ');
  return `[${module}] ${msg}`;
}

export function createLogger(module: string): ServerLogger {
  return {
    error: (...messages: any[]) => {
      console.error(formatMessage(module, 'error', messages));
    },
    warn: (...messages: any[]) => {
      console.warn(formatMessage(module, 'warn', messages));
    },
    info: (...messages: any[]) => {
      if (!isProduction) {
        console.info(formatMessage(module, 'info', messages));
      }
    },
    debug: (...messages: any[]) => {
      if (!isProduction) {
        console.debug(formatMessage(module, 'debug', messages));
      }
    },
  };
}
