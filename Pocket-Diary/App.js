// App.js
import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, FlatList, Image,
  StyleSheet, ActivityIndicator, ScrollView, Alert, Animated
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { NavigationContainer, useFocusEffect } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';

const Stack = createStackNavigator();
const Tab = createBottomTabNavigator();

const USERS_KEY = 'users';
const CURRENT_USER_KEY = 'current_user';
const DIARY_PREFIX = 'diary_';

/* Safe JSON parse helper */
const safeParse = (str, fallback = null) => {
  try {
    if (str === null || str === undefined) return fallback;
    return JSON.parse(str);
  } catch (e) {
    console.warn('safeParse failed:', e, 'input:', str);
    return fallback;
  }
};

export default function App() {
  const [initialRoute, setInitialRoute] = useState(null);

  useEffect(() => {
    const checkLogin = async () => {
      try {
        const userRaw = await AsyncStorage.getItem(CURRENT_USER_KEY);
        const user = safeParse(userRaw);
        setInitialRoute(user ? 'MainApp' : 'Login');
      } catch (e) {
        console.warn('checkLogin error', e);
        setInitialRoute('Login');
      }
    };
    checkLogin();
  }, []);

  if (!initialRoute) {
    return <View style={styles.center}><ActivityIndicator size="large" color="#6C4AB6" /></View>;
  }

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }} initialRouteName={initialRoute}>
        <Stack.Screen name="Login" component={LoginScreen} />
        <Stack.Screen name="Signup" component={SignupScreen} />
        <Stack.Screen name="MainApp" component={MainTabs} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

/* ---------- SIGNUP ---------- */
function SignupScreen({ navigation }) {
  const [email, setEmail] = useState('');
  const [pass, setPass] = useState('');
  const [name, setName] = useState('');

  const signUp = async () => {
    if (!email || !pass || !name) return Alert.alert('Fill all fields!');
    try {
      const usersRaw = await AsyncStorage.getItem(USERS_KEY);
      const users = safeParse(usersRaw, {}) || {};
      const cleanEmail = email.toLowerCase().trim();

      if (users[cleanEmail]) return Alert.alert('Email already exists!');

      users[cleanEmail] = { email: cleanEmail, pass, name };
      await AsyncStorage.setItem(USERS_KEY, JSON.stringify(users));
      await AsyncStorage.setItem(CURRENT_USER_KEY, JSON.stringify(users[cleanEmail]));
      navigation.replace('MainApp');
    } catch (e) {
      console.error('signup error', e);
      Alert.alert('Sign up failed', String(e));
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.authContainer}>
      <Text style={styles.title}>📔 Pocket Diary - Sign Up</Text>
      <TextInput placeholder="Name" style={styles.input} value={name} onChangeText={setName} />
      <TextInput placeholder="Email" style={styles.input} value={email} onChangeText={setEmail} />
      <TextInput placeholder="Password" secureTextEntry style={styles.input} value={pass} onChangeText={setPass} />
      <TouchableOpacity style={styles.btn} onPress={signUp}><Text style={styles.btnText}>Sign Up</Text></TouchableOpacity>
      <TouchableOpacity onPress={() => navigation.navigate('Login')}>
        <Text style={styles.link}>Already have an account? Login</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

/* ---------- LOGIN ---------- */
function LoginScreen({ navigation }) {
  const [email, setEmail] = useState('');
  const [pass, setPass] = useState('');

  const login = async () => {
    if (!email || !pass) return Alert.alert('Please enter email and password');

    try {
      const usersRaw = await AsyncStorage.getItem(USERS_KEY);
      const users = safeParse(usersRaw, {}) || {};

      const user = users[email.toLowerCase()?.trim()];
      if (!user) return Alert.alert('No account found with this email');
      if (user.pass !== pass) return Alert.alert('Incorrect password');

      await AsyncStorage.setItem(CURRENT_USER_KEY, JSON.stringify(user));
      navigation.replace('MainApp');
    } catch (e) {
      console.error('login error', e);
      Alert.alert('Login failed', String(e));
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.authContainer}>
      <Text style={styles.title}>📔 Pocket Diary - Login</Text>

      <TextInput
        placeholder="Email"
        style={styles.input}
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
      />

      <TextInput
        placeholder="Password"
        secureTextEntry
        style={styles.input}
        value={pass}
        onChangeText={setPass}
      />

      <TouchableOpacity style={styles.btn} onPress={login}>
        <Text style={styles.btnText}>Login</Text>
      </TouchableOpacity>

      <TouchableOpacity onPress={() => navigation.navigate('Signup')}>
        <Text style={styles.link}>New user? Sign Up</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

/* ---------- TABS ---------- */
function MainTabs() {
  const [entries, setEntries] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);

  const loadEntries = async () => {
    try {
      const userRaw = await AsyncStorage.getItem(CURRENT_USER_KEY);
      const user = safeParse(userRaw);
      setCurrentUser(user);
      if (user && user.email) {
        const key = `${DIARY_PREFIX}${user.email}`;
        const storedRaw = await AsyncStorage.getItem(key);
        const stored = safeParse(storedRaw, []) || [];
        setEntries(stored.reverse());
      }
    } catch (e) {
      console.warn('loadEntries error', e);
    }
  };

  useEffect(() => { loadEntries(); }, []);

  const addEntry = async (entry) => {
    if (!currentUser || !currentUser.email) return;
    try {
      const key = `${DIARY_PREFIX}${currentUser.email}`;
      const storedRaw = await AsyncStorage.getItem(key);
      const stored = safeParse(storedRaw, []) || [];
      const updatedStored = [...stored, entry];
      await AsyncStorage.setItem(key, JSON.stringify(updatedStored));
      setEntries([entry, ...entries]);
    } catch (e) {
      console.error('addEntry error', e);
      Alert.alert('Save failed', String(e));
    }
  };

  const deleteEntry = async (index) => {
    if (!currentUser || !currentUser.email) return;
    try {
      const key = `${DIARY_PREFIX}${currentUser.email}`;
      const storedRaw = await AsyncStorage.getItem(key);
      const stored = safeParse(storedRaw, []) || [];
      const ui = stored.slice().reverse();
      const updatedUI = ui.filter((_, i) => i !== index);
      const updatedStored = updatedUI.slice().reverse();
      setEntries(updatedUI);
      await AsyncStorage.setItem(key, JSON.stringify(updatedStored));
    } catch (e) {
      console.error('deleteEntry error', e);
      Alert.alert('Delete failed', String(e));
    }
  };

  return (
    <Tab.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: '#6C4AB6' },
        headerTintColor: '#fff',
        tabBarActiveTintColor: '#6C4AB6',
      }}
    >
      <Tab.Screen name="Home">
        {() => <HomeScreen entries={entries} deleteEntry={deleteEntry} />}
      </Tab.Screen>
      <Tab.Screen name="Add Entry">
        {({ navigation }) => <AddEntryScreen addEntry={addEntry} navigation={navigation} />}
      </Tab.Screen>
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}

/* ---------- HOME ---------- */
function HomeScreen({ entries, deleteEntry }) {
  const fadeAnim = useState(new Animated.Value(0))[0];

  useEffect(() => {
    fadeAnim.setValue(0);
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 700,
      useNativeDriver: true,
    }).start();
  }, [entries]);

  return (
    <Animated.View style={[styles.homeContainer, { opacity: fadeAnim }]}>
      <FlatList
        style={{ padding: 16 }}
        data={entries}
        keyExtractor={(_, i) => i.toString()}
        ListEmptyComponent={<Text style={styles.empty}>No diary entries yet.</Text>}
        renderItem={({ item, index }) => (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{item.title}</Text>
            <Text style={styles.cardNote}>{item.note}</Text>
            {item.image ? <Image source={{ uri: item.image }} style={styles.cardImage} /> : null}
            <Text style={styles.cardLocation}>{item.location}</Text>
            <Text style={styles.cardDate}>{item.date}</Text>
            <TouchableOpacity style={styles.deleteBtn} onPress={() => deleteEntry(index)}>
              <Text style={{ color: '#fff', fontWeight: '700' }}>Delete</Text>
            </TouchableOpacity>
          </View>
        )}
      />
    </Animated.View>
  );
}

/* ---------- ADD ENTRY ---------- */
function AddEntryScreen({ addEntry }) {
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [image, setImage] = useState(null);
  const [location, setLocation] = useState('');
  const [saving, setSaving] = useState(false);
  const fadeAnim = useState(new Animated.Value(0))[0];
  const translateY = useState(new Animated.Value(30))[0];

  const showSavedMessage = () => {
    Animated.sequence([
      Animated.parallel([
        Animated.timing(fadeAnim, { toValue: 1, duration: 300, useNativeDriver: true }),
        Animated.timing(translateY, { toValue: 0, duration: 300, useNativeDriver: true })
      ]),
      Animated.delay(1500),
      Animated.parallel([
        Animated.timing(fadeAnim, { toValue: 0, duration: 300, useNativeDriver: true }),
        Animated.timing(translateY, { toValue: 30, duration: 300, useNativeDriver: true })
      ])
    ]).start();
  };

  const pickImage = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        quality: 0.7,
      });
      if (!result.canceled && result.assets?.length) {
        setImage(result.assets[0].uri);
      }
    } catch (err) {
      console.error('ImagePicker Error:', err);
      Alert.alert('Image picker failed');
    }
  };

  const takeImage = async () => {
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) return Alert.alert('Camera permission required');
      const result = await ImagePicker.launchCameraAsync({ quality: 0.7 });
      if (!result.canceled && result.assets?.length) {
        setImage(result.assets[0].uri);
      }
    } catch (err) {
      console.error('Camera Error:', err);
      Alert.alert('Camera failed');
    }
  };

  const getLocation = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return Alert.alert('Location permission denied');
      const loc = await Location.getCurrentPositionAsync({});
      setLocation(`Lat: ${loc.coords.latitude.toFixed(3)}, Lng: ${loc.coords.longitude.toFixed(3)}`);
    } catch (err) {
      console.error('Location error:', err);
      Alert.alert('Location Error');
    }
  };

  const saveEntry = async () => {
    if (!title || !note) return Alert.alert('Please fill title and note');
    try {
      setSaving(true);
      const newEntry = { title, note, image, location, date: new Date().toLocaleString() };
      await addEntry(newEntry);
      setTitle(''); setNote(''); setImage(null); setLocation('');
      showSavedMessage();
    } catch (e) {
      console.error('Save error:', e);
      Alert.alert('Failed to save');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#EDEBFA' }}>
      <ScrollView contentContainerStyle={{ padding: 20 }}>
        <Text style={styles.addEntryTitle}>✨ Add New Diary Entry</Text>

        <TextInput
          placeholder="Title"
          value={title}
          onChangeText={setTitle}
          style={styles.input}
          placeholderTextColor="#777"
        />

        <TextInput
          placeholder="Write your thoughts..."
          value={note}
          onChangeText={setNote}
          multiline
          style={[styles.input, { height: 120, textAlignVertical: 'top' }]}
          placeholderTextColor="#777"
        />

        {image ? <Image source={{ uri: image }} style={styles.preview} /> : null}

        <View style={styles.buttonRow}>
          <TouchableOpacity style={styles.smallBtn} onPress={pickImage}><Text style={styles.btnText}>Gallery</Text></TouchableOpacity>
          <TouchableOpacity style={styles.smallBtn} onPress={takeImage}><Text style={styles.btnText}>Camera</Text></TouchableOpacity>
          <TouchableOpacity style={styles.smallBtn} onPress={getLocation}><Text style={styles.btnText}>📍</Text></TouchableOpacity>
        </View>

        <TouchableOpacity style={styles.btn} onPress={saveEntry} disabled={saving}>
          <Text style={styles.btnText}>{saving ? 'Saving...' : 'Save Entry'}</Text>
        </TouchableOpacity>
      </ScrollView>

      <Animated.View style={[styles.savedMessage, { opacity: fadeAnim, transform: [{ translateY }] }]}>
        <Text style={{ color: '#fff', fontWeight: '700', fontSize: 16 }}>✅ Saved! Added to entries</Text>
      </Animated.View>
    </View>
  );
}

/* ---------- PROFILE (without Delete Account) ---------- */
function ProfileScreen({ navigation }) {
  const [user, setUser] = useState(null);

  useFocusEffect(
    useCallback(() => {
      AsyncStorage.getItem(CURRENT_USER_KEY).then((u) => setUser(safeParse(u)));
    }, [])
  );

  const logout = async () => {
    await AsyncStorage.removeItem(CURRENT_USER_KEY);
    navigation.replace('Login');
  };

  if (!user)
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#6C4AB6" />
      </View>
    );

  return (
    <View style={styles.profileContainer}>
      <Text style={styles.profileName}>👤 {user.name}</Text>
      <Text style={styles.profileEmail}>{user.email}</Text>

      <TouchableOpacity
        style={[styles.logbtn, { marginTop: 20 }]}
        onPress={logout}
      >
        <Text style={styles.btnText}>Logout</Text>
      </TouchableOpacity>
    </View>
  );
}

/* ---------- STYLES ---------- */
const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F8F6FB' },
  authContainer: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 24, backgroundColor: '#F8F6FB' },
  title: { fontSize: 26, fontWeight: '800', marginBottom: 24, color: '#6C4AB6', textAlign: 'center' },
  input: {
    width: '100%', backgroundColor: '#FFFFFF', borderRadius: 14, paddingVertical: 12,
    paddingHorizontal: 16, marginBottom: 14, fontSize: 16, borderWidth: 1, borderColor: '#E5D9F2',
    shadowColor: '#6C4AB6', shadowOpacity: 0.12, shadowRadius: 6, elevation: 3,
  },
  btn: {
    width: '100%', backgroundColor: '#6C4AB6', paddingVertical: 14, borderRadius: 14,
    alignItems: 'center', marginTop: 10, shadowColor: '#6C4AB6', shadowOpacity: 0.25, shadowRadius: 6, elevation: 5,
  },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  link: { color: '#6C4AB6', marginTop: 12, fontWeight: '600' },
  homeContainer: { flex: 1, backgroundColor: '#EDEBFA' },
  card: { backgroundColor: '#fff', padding: 16, borderRadius: 16, marginBottom: 12, shadowColor: '#6C4AB6', shadowOpacity: 0.1, shadowRadius: 6, elevation: 3 },
  cardTitle: { fontSize: 18, fontWeight: '700', color: '#6C4AB6' },
  cardNote: { fontSize: 15, marginVertical: 8, color: '#444' },
  cardImage: { width: '100%', height: 160, borderRadius: 12, marginVertical: 8 },
  cardLocation: { fontSize: 12, color: '#666' },
  cardDate: { fontSize: 12, color: '#999', marginTop: 4 },
  deleteBtn: { backgroundColor: '#E14D2A', paddingVertical: 6, borderRadius: 8, alignItems: 'center', marginTop: 10 },
  empty: { textAlign: 'center', color: '#777', marginTop: 60, fontSize: 16 },
  addEntryTitle: { fontSize: 22, fontWeight: '700', color: '#6C4AB6', marginBottom: 12 },
  preview: { width: '100%', height: 180, borderRadius: 16, marginVertical: 12 },
  buttonRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  smallBtn: { flex: 1, backgroundColor: '#6C4AB6', marginHorizontal: 4, paddingVertical: 10, borderRadius: 12, alignItems: 'center' },
  savedMessage: { position: 'absolute', bottom: 40, alignSelf: 'center', backgroundColor: '#35ce49ff', paddingHorizontal: 24, paddingVertical: 10, borderRadius: 20, shadowColor: '#6C4AB6', shadowOpacity: 0.3, shadowRadius: 8, elevation: 5 },
  profileContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F8F6FB' },
  profileName: { fontSize: 24, fontWeight: '700', color: '#6C4AB6' },
  profileEmail: { fontSize: 16, color: '#555', marginTop: 8 },
  logbtn: { backgroundColor: '#6C4AB6', padding: 14, borderRadius: 14, width: '60%', alignItems: 'center' },
});
