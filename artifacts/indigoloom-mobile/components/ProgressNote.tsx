import { type ReactNode } from 'react';
import { requestProgressPhotoUpload, requestSewingEntryPhotoUpload } from '@workspace/api-client-react';
import { Feather } from '@expo/vector-icons';
import { File } from 'expo-file-system';
import { fetch as expoFetch } from 'expo/fetch';
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { Alert, Linking, Pressable, StyleSheet, View, type StyleProp, type ImageStyle } from 'react-native';
import ReanimatedSwipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import { LoomText, fonts } from '@/components/loom';
import { PrivatePhoto } from '@/components/PrivatePhoto';
import { useColors, useSewingColors } from '@/hooks/useColors';

const photoTypes = ['image/jpeg', 'image/png', 'image/webp'];

type UploadRequest = typeof requestProgressPhotoUpload;

// Uploads a progress photo to private storage and returns the path to save on the note.
export function uploadProgressPhoto(projectId: string, photo: ImagePicker.ImagePickerAsset) {
  return uploadNotePhoto(requestProgressPhotoUpload, projectId, photo);
}

// The same for a sewing note's photo.
export function uploadSewingNotePhoto(projectId: string, photo: ImagePicker.ImagePickerAsset) {
  return uploadNotePhoto(requestSewingEntryPhotoUpload, projectId, photo);
}

async function uploadNotePhoto(request: UploadRequest, projectId: string, photo: ImagePicker.ImagePickerAsset): Promise<{ photoPath: string } | { error: string }> {
  const file = new File(photo.uri);
  const contentType = photo.mimeType || 'image/jpeg';
  const size = photo.fileSize ?? file.size;
  if (size > 10 * 1024 * 1024) return { error: 'Choose a photo smaller than 10 MB.' };
  if (!photoTypes.includes(contentType)) return { error: 'Choose a JPEG, PNG, or WebP photo.' };
  try {
    const upload = await request(projectId, {
      name: photo.fileName || 'progress-photo',
      size: Math.max(1, size),
      contentType: contentType as 'image/jpeg' | 'image/png' | 'image/webp',
    });
    const response = await expoFetch(upload.uploadURL, { method: 'PUT', headers: { 'Content-Type': contentType }, body: file });
    if (!response.ok) throw new Error('Photo upload failed.');
    return { photoPath: upload.photoPath };
  } catch {
    return { error: 'We could not upload this photo. Please try again or remove it.' };
  }
}

// Opens the photo library. Returns null when the maker cancels or access is refused.
export async function pickProgressPhoto(): Promise<ImagePicker.ImagePickerAsset | null | { error: string }> {
  try {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Photo library access', 'Allow access to choose a progress photo in Settings.', [
        { text: 'Not now', style: 'cancel' },
        { text: 'Open Settings', onPress: () => { void Linking.openSettings(); } },
      ]);
      return null;
    }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85 });
    return result.canceled ? null : result.assets[0] ?? null;
  } catch {
    return { error: 'We could not open your photo library. Please try again.' };
  }
}

export function SavedProgressPhoto({ projectId, entryId, style }: { projectId: string; entryId: string; style?: StyleProp<ImageStyle> }) {
  return <PrivatePhoto path={`/api/projects/${projectId}/progress/${entryId}/photo`} style={style} label="Photo from this progress entry" />;
}

export function SavedSewingNotePhoto({ projectId, entryId, style }: { projectId: string; entryId: string; style?: StyleProp<ImageStyle> }) {
  return <PrivatePhoto path={`/api/sewing-projects/${projectId}/entries/${entryId}/photo`} style={style} label="Photo from this note" />;
}

// The optional photo on a sewing note form: choose one, see it, or take it off.
// `saved` is the note's current photo when editing.
export function NotePhotoPicker({ photo, saved, onPick, onRemove, testID }: {
  photo: ImagePicker.ImagePickerAsset | null;
  saved?: ReactNode;
  onPick: (photo: ImagePicker.ImagePickerAsset | null | { error: string }) => void;
  onRemove: () => void;
  testID: string;
}) {
  const colors = useSewingColors();
  const hasPhoto = Boolean(photo || saved);
  return (
    <View style={{ marginBottom: 10 }}>
      <LoomText style={[styles.photoLabel, { color: colors.foreground }]}>Photo (optional)</LoomText>
      <View style={styles.photoControls}>
        <Pressable accessibilityRole="button" onPress={() => { void pickProgressPhoto().then(onPick); }} style={[styles.photoButton, { borderColor: colors.border }]} testID={testID}>
          <Feather name="image" size={17} color={colors.primaryText} />
          <LoomText style={{ color: colors.primaryText, fontFamily: fonts.semibold, fontSize: 15 }}>{hasPhoto ? 'Choose another photo' : 'Choose a photo'}</LoomText>
        </Pressable>
        {hasPhoto ? <Pressable accessibilityRole="button" accessibilityLabel="Remove photo" onPress={onRemove} style={styles.removePhoto} testID={`${testID}-remove`}><Feather name="x" size={18} color={colors.mutedForeground} /></Pressable> : null}
      </View>
      {photo ? <Image source={{ uri: photo.uri }} style={styles.photoPreview} contentFit="cover" accessibilityLabel="Chosen note photo" /> : saved ?? null}
    </View>
  );
}

// Under a note's photo: puts that photo on the project's card, or takes it off.
export function CardPhotoButton({ chosen, onPress, sewing = false, testID }: { chosen: boolean; onPress: () => void; sewing?: boolean; testID: string }) {
  const yarnColors = useColors();
  const sewingColors = useSewingColors();
  const colors = sewing ? sewingColors : yarnColors;
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: chosen }} accessibilityLabel={chosen ? 'Take this photo off the card' : 'Use this photo on the project card'} onPress={onPress} style={styles.cardPhotoButton} testID={testID}>
      <Feather name={chosen ? 'check' : 'image'} size={15} color={colors.primaryText} />
      <LoomText style={{ color: colors.primaryText, fontFamily: fonts.semibold, fontSize: 14 }}>{chosen ? 'Card photo' : 'Use as card photo'}</LoomText>
    </Pressable>
  );
}

// Swipe left on a note to delete it and swipe right to edit it, as in Mail and Messages.
export function SwipeableNote({ onEdit, onDelete, testID, sewing = false, children }: {
  onEdit: () => void;
  onDelete: () => void;
  testID: string;
  sewing?: boolean;
  children: ReactNode;
}) {
  const yarnColors = useColors();
  const sewingColors = useSewingColors();
  const colors = sewing ? sewingColors : yarnColors;
  return (
    <ReanimatedSwipeable
      friction={2}
      leftThreshold={60}
      rightThreshold={60}
      overshootLeft={false}
      overshootRight={false}
      containerStyle={styles.swipeContainer}
      renderLeftActions={(_progress, _translation, methods) => (
        <Pressable accessibilityRole="button" accessibilityLabel="Edit note" onPress={() => { methods.close(); onEdit(); }} style={[styles.action, styles.leftAction, { backgroundColor: colors.primary }]} testID={`${testID}-edit`}>
          <Feather name="edit-2" size={18} color={colors.primaryForeground} />
          <LoomText style={[styles.actionText, { color: colors.primaryForeground }]}>Edit</LoomText>
        </Pressable>
      )}
      renderRightActions={(_progress, _translation, methods) => (
        <Pressable accessibilityRole="button" accessibilityLabel="Delete note" onPress={() => { methods.close(); onDelete(); }} style={[styles.action, styles.rightAction, { backgroundColor: colors.destructive }]} testID={`${testID}-delete`}>
          <Feather name="trash-2" size={18} color={colors.destructiveForeground} />
          <LoomText style={[styles.actionText, { color: colors.destructiveForeground }]}>Delete</LoomText>
        </Pressable>
      )}
    >
      <View accessibilityActions={[{ name: 'edit', label: 'Edit note' }, { name: 'delete', label: 'Delete note' }]} onAccessibilityAction={(event) => (event.nativeEvent.actionName === 'edit' ? onEdit() : onDelete())} testID={testID}>
        {children}
      </View>
    </ReanimatedSwipeable>
  );
}

// Asks before a note is deleted, with the native confirmation dialog.
export function confirmDeleteNote(onConfirm: () => void) {
  Alert.alert('Delete this note?', 'This can’t be undone.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: onConfirm },
  ]);
}

const styles = StyleSheet.create({
  photoLabel: { fontFamily: fonts.semibold, fontSize: 15, marginBottom: 8 },
  photoControls: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  photoButton: { minHeight: 42, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 8 },
  removePhoto: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  photoPreview: { width: '100%', height: 190, borderRadius: 12, marginBottom: 2 },
  cardPhotoButton: { minHeight: 36, flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', marginTop: 4 },
  swipeContainer: { marginBottom: 8, borderRadius: 13 },
  action: { width: 88, alignItems: 'center', justifyContent: 'center', gap: 4 },
  leftAction: { borderTopLeftRadius: 13, borderBottomLeftRadius: 13, marginRight: -13, paddingRight: 13 },
  rightAction: { borderTopRightRadius: 13, borderBottomRightRadius: 13, marginLeft: -13, paddingLeft: 13 },
  actionText: { fontFamily: fonts.semibold, fontSize: 14 },
});
