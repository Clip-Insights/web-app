import { Component } from 'react';
import PropTypes from 'prop-types';
import { isRouteErrorResponse, useRouteError } from 'react-router';
import RecoveryScreen from './RecoveryScreen';

export default class AppErrorBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error, info) {
    console.error('Application error:', error?.message, info.componentStack);
  }
  render() {
    return this.state.failed ? (
      <RecoveryScreen
        code="!"
        title="A page came loose."
        description="Something broke on our side. Your saved PDFs are safe. Reloading usually fixes it."
        retry={() => window.location.reload()}
      />
    ) : (
      this.props.children
    );
  }
}
AppErrorBoundary.propTypes = { children: PropTypes.node.isRequired };

export function RouteErrorScreen() {
  const error = useRouteError();
  const missing = isRouteErrorResponse(error) && error.status === 404;
  return missing ? (
    <RecoveryScreen
      code="404"
      title="Lost the thread?"
      description="This page doesn’t exist. The link may be incomplete or out of date."
      home="/"
      homeLabel="Go to dashboard"
    />
  ) : (
    <RecoveryScreen
      code="!"
      title="A page came loose."
      description="Something broke on our side. Your saved PDFs are safe. Reloading usually fixes it."
      retry={() => window.location.reload()}
    />
  );
}
