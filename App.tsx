import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View } from 'react-native';

export default function App() {
  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.title}>aiResort</Text>
        <Text style={styles.subtitle}>Your project is ready.</Text>
      </View>
      <StatusBar style="auto" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f3f7f5',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 20,
    paddingHorizontal: 32,
    paddingVertical: 28,
  },
  title: {
    color: '#173f35',
    fontSize: 36,
    fontWeight: '700',
  },
  subtitle: {
    color: '#587068',
    fontSize: 16,
    marginTop: 8,
  },
});
