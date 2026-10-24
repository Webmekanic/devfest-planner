import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { AgentLogProvider } from './webmcp/AgentLog.jsx';
import { ConfirmProvider } from './ui/ConfirmProvider.jsx';
import './styles.css';

// No <StrictMode> on purpose: its double-mount in dev registers and unregisters
// every tool twice, which makes the tool list flicker during a live demo.
createRoot(document.getElementById('root')).render(
  <AgentLogProvider>
    <ConfirmProvider>
      <App />
    </ConfirmProvider>
  </AgentLogProvider>,
);
