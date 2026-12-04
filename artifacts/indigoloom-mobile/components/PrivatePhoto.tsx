import { useEffect, useState } from 'react';
import { useAuth } from '@clerk/expo';
import { Image } from 'expo-image';
import { StyleSheet, type ImageStyle, type StyleProp } from 'react-native';
import { useColors } from '@/hooks/useColors';

// A photo from private storage, loaded with the maker's sign-in.
export function PrivatePhoto({ path, style, label }: { path: string; style?: StyleProp<ImageStyle>; label: string }) {
  const colors = useColors();
  const { getToken } = useAuth();
  const [token, setToken] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    void getToken().then((value) => {
      if (active) setToken(value ?? null);
    });
    return () => { active = false; };
  }, [getToken]);
  const domain = process.env.EXPO_PUBLIC_DOMAIN;
  if (!domain || !token) return null;
  return (
    <Image
      source={{
        uri: `https://${domain}${path}`,
        headers: { Authorization: `Bearer ${token}` },
      }}
      style={[styles.savedPhoto, { backgroundColor: colors.muted }, style]}
      contentFit="cover"
      accessibilityLabel={label}
    />
  );
}


const styles = StyleSheet.create({
  savedPhoto: { width: '100%', height: 220, borderRadius: 12, marginTop: 10 },
});
