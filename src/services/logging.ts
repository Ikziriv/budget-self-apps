import { LogEntry } from '../types';

const LOG_MAX_LIMIT = 500; // Keep only latest 500 log lines to preserve memory

export const logger = {
  info(module: string, message: string, details?: string) {
    this.log('info', module, message, details);
  },

  warn(module: string, message: string, details?: string) {
    this.log('warn', module, message, details);
  },

  error(module: string, message: string, details?: string) {
    this.log('error', module, message, details);
  },

  debug(module: string, message: string, details?: string) {
    this.log('debug', module, message, details);
  },

  log(level: LogEntry['level'], module: string, message: string, details?: string) {
    const timestamp = new Date().toISOString();
    const entry: LogEntry = { timestamp, level, module, message, details };
    
    // Console output with standard coloring
    const style = 
      level === 'error' ? 'color: #ef4444; font-weight: bold' :
      level === 'warn' ? 'color: #f59e0b; font-weight: bold' :
      level === 'info' ? 'color: #3b82f6;' : 'color: #94a3b8; font-style: italic';

    console.log(`%c[${timestamp}] [${level.toUpperCase()}] [${module}] ${message}`, style, details || '');

    // Save in LocalStorage
    try {
      const logs = this.getLogs();
      logs.unshift(entry);
      if (logs.length > LOG_MAX_LIMIT) {
        logs.pop();
      }
      localStorage.setItem('fv_system_logs', JSON.stringify(logs));
      
      // Dispatch custom event for real-time Developer Log Widget refresh
      window.dispatchEvent(new CustomEvent('app:new-log-entry', { detail: entry }));
    } catch (err) {
      console.error('Failed to append system logs in LocalStorage:', err);
    }
  },

  getLogs(): LogEntry[] {
    try {
      const logsStr = localStorage.getItem('fv_system_logs');
      return logsStr ? JSON.parse(logsStr) : [];
    } catch (err) {
      console.error('Failed to retrieve system logs:', err);
      return [];
    }
  },

  clearLogs(): void {
    try {
      localStorage.removeItem('fv_system_logs');
      logger.info('System', 'Diagnostic logging logs cleared.');
    } catch (err) {
      console.error('Failed to clear logs:', err);
    }
  }
};
