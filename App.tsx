import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import CalculatorApp from './src/CalculatorApp';

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <CalculatorApp />
    </SafeAreaProvider>
  );
}

