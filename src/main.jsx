import React from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';
import App from './App.jsx';

class Guard extends React.Component {
  state = {};
  static getDerivedStateFromError(error) { return { error }; }
  render() {
    if (!this.state.error) return this.props.children;
    return <pre className="crash">Erro no NERO CINE: {String(this.state.error)}{'\n\n'}
      <button onClick={() => { try { window.localStorage.clear(); } catch (_) {} window.location.reload(); }}>Limpar dados e recarregar</button></pre>;
  }
}
createRoot(document.getElementById('root')).render(<Guard><App /></Guard>);
