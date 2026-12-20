import { Stack, ThemeProvider, DarkTheme, DefaultTheme } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { DMSans_400Regular } from '@expo-google-fonts/dm-sans/400Regular';
import { DMSans_700Bold } from '@expo-google-fonts/dm-sans/700Bold';
import { DMSerifText_400Regular } from '@expo-google-fonts/dm-serif-text/400Regular';
import { useColorScheme } from 'react-native';
import { LedgerProvider, useLedger } from '../store';
import Setup from '../setup';
function Routes() {
  const { model } = useLedger();
  return model.currency ? <Stack screenOptions={{ headerShown: false }} /> : <Setup />;
}
export default function Root() {
  const [ready, error] = useFonts({
    Sans: DMSans_400Regular,
    Bold: DMSans_700Bold,
    Serif: DMSerifText_400Regular,
  });
  const dark = useColorScheme() === 'dark';
  if (!ready && !error) return null;
  return (
    <ThemeProvider value={dark ? DarkTheme : DefaultTheme}>
      <LedgerProvider>
        <StatusBar style={dark ? 'light' : 'dark'} />
        <Routes />
      </LedgerProvider>
    </ThemeProvider>
  );
}
