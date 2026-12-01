import React, { Component, ReactNode } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { Warning } from 'phosphor-react-native';
import StateView from './StateView';
import { tokens } from '../theme/tokens';
import { ErrorLogger } from '../services/ErrorLogger';
import ErrorModal from './ErrorModal';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
  onError?: (error: Error, errorInfo: React.ErrorInfo) => void;
  resetOnPropsChange?: boolean;
  resetKeys?: Array<string | number>;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: React.ErrorInfo | null;
  errorId: string;
  showErrorModal: boolean;
  errorModalTitle: string;
  errorModalMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  private resetTimeoutId: number | null = null;
  
  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
      errorId: '',
      showErrorModal: false,
      errorModalTitle: '',
      errorModalMessage: '',
    };
  }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return {
      hasError: true,
      error,
      errorId: Date.now().toString(),
    };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    ErrorLogger.error('ErrorBoundary caught an error', 'ErrorBoundary', error, { componentStack: errorInfo.componentStack });

    if (this.props.onError) {
      try {
        this.props.onError(error, errorInfo);
      } catch (onErrorError) {
        ErrorLogger.error('Error in onError callback', 'ErrorBoundary', onErrorError instanceof Error ? onErrorError : new Error(String(onErrorError)));
      }
    }

    this.setState({
      error,
      errorInfo,
    });
  }

  componentDidUpdate(prevProps: Props) {
    const { resetKeys, resetOnPropsChange } = this.props;
    const { hasError } = this.state;

    if (hasError && resetKeys && prevProps.resetKeys) {
      const hasResetKeyChanged = resetKeys.some(
        (resetKey, index) => resetKey !== prevProps.resetKeys![index]
      );

      if (hasResetKeyChanged) {
        this.resetErrorBoundary();
      }
    }

    if (hasError && resetOnPropsChange && prevProps !== this.props) {
      this.resetErrorBoundary();
    }
  }

  resetErrorBoundary = () => {
    if (this.resetTimeoutId) {
      clearTimeout(this.resetTimeoutId);
    }

    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
      errorId: '',
      showErrorModal: false,
      errorModalTitle: '',
      errorModalMessage: '',
    });
  };

  handleRetry = () => {
    this.resetErrorBoundary();
  };

  handleReportError = () => {
    const { error } = this.state;
    if (!error) return;

    this.setState({
      showErrorModal: true,
      errorModalTitle: 'Error Report',
      errorModalMessage: `Error: ${error.message}\n\nError details have been logged to console for debugging.`,
    });

    const { errorInfo } = this.state;
    const errorReport = {
      message: error.message,
      stack: error.stack,
      componentStack: errorInfo?.componentStack,
      timestamp: new Date().toISOString(),
      userAgent: 'React Native App',
    };
    ErrorLogger.error('ErrorBoundary error report', 'ErrorBoundary', new Error(JSON.stringify(errorReport)));
  };

  handleCloseErrorModal = () => {
    this.setState({
      showErrorModal: false,
      errorModalTitle: '',
      errorModalMessage: '',
    });
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <View style={styles.container}>
          <StateView
            icon={Warning}
            title="Something went wrong"
            body="The app can keep running, but some things may not work. Try again."
            actionLabel="Try again"
            onAction={this.handleRetry}
            secondaryLabel="Report error"
            onSecondary={this.handleReportError}
          />

          {__DEV__ && this.state.error && (
            <ScrollView style={styles.debugContainer}>
              <Text style={styles.debugText}>{this.state.error.message}</Text>
              {this.state.error.stack && <Text style={styles.debugStack}>{this.state.error.stack}</Text>}
            </ScrollView>
          )}

          <ErrorModal
            visible={this.state.showErrorModal}
            title={this.state.errorModalTitle}
            message={this.state.errorModalMessage}
            onClose={this.handleCloseErrorModal}
          />
        </View>
      );
    }

    return this.props.children;
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: tokens.color.ground,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  debugContainer: {
    maxHeight: 200,
    width: '100%',
    maxWidth: 420,
    backgroundColor: tokens.color.surface,
    borderRadius: tokens.radius.card,
    padding: 16,
    marginTop: 24,
  },
  debugText: {
    fontSize: 13,
    fontWeight: '700',
    color: tokens.color.danger,
    marginBottom: 8,
  },
  debugStack: {
    fontSize: 11,
    color: tokens.color.inkFaint,
  },
});
