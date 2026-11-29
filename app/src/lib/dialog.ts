// Alert.alert tidak melakukan apa pun di react-native-web, sehingga di web
// pemberitahuan memakai dialog bawaan peramban.
import { Alert, Platform } from 'react-native';

export function notify(title: string, message?: string, onOk?: () => void): void {
  if (Platform.OS === 'web') {
    window.alert(message ? `${title}\n\n${message}` : title);
    onOk?.();
    return;
  }
  Alert.alert(title, message, onOk ? [{ text: 'OK', onPress: onOk }] : undefined);
}
