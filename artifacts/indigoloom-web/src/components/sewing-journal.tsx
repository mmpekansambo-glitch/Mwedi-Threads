import { type ReactNode, useEffect, useState } from 'react';
import { ArrowRight, Feather, Plus, X } from 'lucide-react';
import { requestSewingEntryPhotoUpload, setSewingProjectCardPhoto, useAddSewingProjectEntry, useDeleteSewingProjectEntry, useUpdateSewingProjectEntry } from '@workspace/api-client-react';
import type { SaveSewingProjectEntry, SewingProject, SewingProjectEntry } from '@workspace/api-client-react';
import { DateWheelField } from '@/components/date-wheel-field';
import { NEW_NOTE, NoteEditingProvider, useNoteEditing, useNoteEditor } from '@/components/note-editing';
import { NoteMenu } from '@/components/progress-entry';

const pad2 = (value: number) => String(value).padStart(2, '0');
const localDay = (date: Date) => `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
const tooLong = 'Keep your note under 2,000 characters.';
const photoTypes = ['image/jpeg', 'image/png', 'image/webp'] as const;

export function sewingNotePhotoUrl(projectId: string, entryId: string) {
  return `/api/sewing-projects/${projectId}/entries/${entryId}/photo`;
}

// Uploads a note photo to private storage and returns the path to save on the note.
async function uploadNotePhoto(projectId: string, photo: File): Promise<{ photoPath: string } | { error: string }> {
  if (photo.size > 10 * 1024 * 1024) return { error: 'Choose a photo smaller than 10 MB.' };
  if (!(photoTypes as readonly string[]).includes(photo.type)) return { error: 'Choose a JPEG, PNG, or WebP photo.' };
  const contentType = photo.type as typeof photoTypes[number];
  try {
    const upload = await requestSewingEntryPhotoUpload(projectId, { name: photo.name || 'note-photo', size: photo.size, contentType });
    const uploaded = await fetch(upload.uploadURL, { method: 'PUT', headers: { 'Content-Type': contentType }, body: photo });
    if (!uploaded.ok) throw new Error('The photo upload did not finish.');
    return { photoPath: upload.photoPath };
  } catch {
    return { error: 'We couldn’t upload that photo. Try again or save without it.' };
  }
}

function usePreview(photo: File | null) {
  const [preview, setPreview] = useState('');
  useEffect(() => {
    if (!photo) { setPreview(''); return; }
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);
  return preview;
}

// The optional photo on a note: pick one, see it, or take it off.
function NotePhotoField({ id, current, newPhoto, preview, onPick, onRemove }: {
  id: string;
  current?: string;
  newPhoto: File | null;
  preview: string;
  onPick: (photo: File | null) => void;
  onRemove: () => void;
}) {
  return <div className="field-block progress-photo-field">
    <label htmlFor={id}>{current && !newPhoto ? 'Photo' : 'Add a photo (optional)'}</label>
    {preview
      ? <div className="progress-photo-preview"><img src={preview} alt="New note photo preview"/><button type="button" className="button button-quiet" onClick={() => onPick(null)}>Remove photo</button></div>
      : current
        ? <div className="progress-photo-preview"><img src={current} alt="Current note photo"/><button type="button" className="button button-quiet" onClick={onRemove} data-testid="button-edit-note-remove-photo">Remove photo <X size={14}/></button></div>
        : null}
    <input id={id} type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => onPick(event.target.files?.[0] ?? null)} data-testid={`${id === 'sewing-note-photo' ? 'input-sewing-note-photo' : 'input-edit-note-photo'}`}/>
  </div>;
}

// A sewing project's dated notes, newest first, with add, edit and delete.
// renderBar puts the page's floating bar inside the journal, so its
// "Add a note" opens the same new-note form (#119).
export function SewingJournal({ project, onChanged, renderBar }: { project: SewingProject; onChanged: () => void; renderBar?: (addNote: () => void) => ReactNode }) {
  return <NoteEditingProvider><Journal project={project} onChanged={onChanged}/>{renderBar && <JournalBar render={renderBar}/>}</NoteEditingProvider>;
}

function JournalBar({ render }: { render: (addNote: () => void) => ReactNode }) {
  const notes = useNoteEditing();
  const addNote = () => {
    void notes.open(NEW_NOTE).then((opened) => {
      if (opened) requestAnimationFrame(() => document.getElementById('sewing-note')?.focus());
    });
  };
  return render(addNote);
}

function Journal({ project, onChanged }: { project: SewingProject; onChanged: () => void }) {
  const notes = useNoteEditing();
  const adding = notes.openId === NEW_NOTE;
  return <section className="sewing-detail-fabric sewing-journal">
    <div className="progress-log-heading"><div><h2 className="serif">Notes journal</h2></div><button className="button button-primary button-small" onClick={() => { if (adding) notes.close(); else void notes.open(NEW_NOTE); }} data-testid="button-add-sewing-note">{adding ? <X size={15}/> : <Plus size={15}/>} {adding ? 'Close note' : 'Add a note'}</button></div>
    {adding && <NewNoteForm project={project} onSaved={onChanged} onClose={notes.close}/>}
    {project.entries.length
      ? <div className="timeline">{project.entries.map((entry) => <NoteCard key={entry.id} project={project} entry={entry} onChanged={onChanged}/>)}</div>
      : !adding && <div className="journal-empty"><h3>No notes yet</h3><p>Jot down what you did each time you sew.</p><button className="button button-outline" onClick={() => { void notes.open(NEW_NOTE); }} data-testid="button-first-sewing-note">Add your first note <ArrowRight size={15}/></button></div>}
  </section>;
}

function NewNoteForm({ project, onSaved, onClose }: { project: SewingProject; onSaved: () => void; onClose: () => void }) {
  const [text, setText] = useState('');
  const [photo, setPhoto] = useState<File | null>(null);
  const preview = usePreview(photo);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const add = useAddSewingProjectEntry();
  const persist = async (): Promise<boolean> => {
    if (!text.trim()) { setError('Write a note first.'); return false; }
    if (text.length > 2000) { setError(tooLong); return false; }
    setError('');
    setSaving(true);
    try {
      const data: SaveSewingProjectEntry = { notes: text.trim() };
      if (photo) {
        const uploaded = await uploadNotePhoto(project.id, photo);
        if ('error' in uploaded) { setError(uploaded.error); return false; }
        data.photoPath = uploaded.photoPath;
      }
      await add.mutateAsync({ sewingProjectId: project.id, data });
    } catch {
      setError('Your note didn’t save this time. Please try again.');
      return false;
    } finally {
      setSaving(false);
    }
    setText('');
    setPhoto(null);
    onSaved();
    return true;
  };
  useNoteEditor(NEW_NOTE, { dirty: () => Boolean(text.trim()) || Boolean(photo), save: persist });
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (await persist()) onClose();
  };
  return <form className="progress-form loom-card" onSubmit={submit} noValidate data-testid="form-sewing-note">
    <div className="field-block"><label htmlFor="sewing-note">What did you work on?</label><textarea id="sewing-note" rows={3} placeholder="Cut the pieces, sewed the darts, tried on for fit…" value={text} onChange={(event) => setText(event.target.value)} data-testid="input-sewing-note"/></div>
    <NotePhotoField id="sewing-note-photo" newPhoto={photo} preview={preview} onPick={(picked) => { setPhoto(picked); setError(''); }} onRemove={() => setPhoto(null)}/>
    {error && <p className="mutation-error" role="alert">{error}</p>}
    <div className="form-actions"><button type="button" className="button button-quiet" onClick={onClose} data-testid="button-cancel-sewing-note">Cancel</button><button type="submit" className="button button-primary" disabled={saving} data-testid="button-save-sewing-note">{saving ? 'Saving note…' : 'Save note'} <ArrowRight size={15}/></button></div>
  </form>;
}

function NoteCard({ project, entry, onChanged }: { project: SewingProject; entry: SewingProjectEntry; onChanged: () => void }) {
  const notes = useNoteEditing();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const remove = useDeleteSewingProjectEntry();
  const deleteNote = () => remove.mutate({ sewingProjectId: project.id, entryId: entry.id }, { onSuccess: onChanged });
  const [cardError, setCardError] = useState(false);
  const onCard = project.cardPhotoEntryId === entry.id;
  const toggleCard = () => {
    setCardError(false);
    setSewingProjectCardPhoto(project.id, { cardPhotoEntryId: onCard ? null : entry.id, cardPhotoFabricId: null }).then(onChanged, () => setCardError(true));
  };
  return <article className="timeline-entry" data-testid={`entry-sewing-note-${entry.id}`}>
    <span className="timeline-marker"><Feather size={13}/></span>
    {notes.openId === entry.id
      ? <EditNoteForm project={project} entry={entry} onSaved={onChanged} onClose={notes.close}/>
      : <div className="timeline-card loom-card">
        <div className="timeline-entry-top">
          <time>{new Intl.DateTimeFormat('en', { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date(entry.createdAt))}</time>
          {onCard && <span className="card-photo-mark" data-testid={`text-card-photo-${entry.id}`}>Card photo</span>}
          <NoteMenu entryId={entry.id} onEdit={() => { setConfirmDelete(false); void notes.open(entry.id); }} onDelete={() => setConfirmDelete(true)} cardPhoto={entry.photoPath ? { chosen: onCard, onToggle: toggleCard } : undefined}/>
        </div>
        {confirmDelete && <div className="confirm-banner note-confirm"><div><b>Delete this note?</b><span>This can’t be undone.</span></div><button type="button" className="button button-quiet" onClick={() => setConfirmDelete(false)} data-testid={`button-cancel-delete-note-${entry.id}`}>Cancel</button><button type="button" className="button button-danger" onClick={deleteNote} disabled={remove.isPending} data-testid={`button-confirm-delete-note-${entry.id}`}>{remove.isPending ? 'Deleting…' : 'Delete note'}</button></div>}
        {remove.isError && <p className="mutation-error">We couldn’t delete that note. Please try again.</p>}
        {cardError && <p className="mutation-error">We couldn’t change the card photo. Please try again.</p>}
        <p>{entry.notes}</p>
        {entry.photoPath && <img className="timeline-photo" src={sewingNotePhotoUrl(project.id, entry.id)} alt={`Note photo for ${project.title}`} loading="lazy" data-testid={`img-sewing-note-photo-${entry.id}`}/>}
      </div>}
  </article>;
}

function EditNoteForm({ project, entry, onSaved, onClose }: { project: SewingProject; entry: SewingProjectEntry; onSaved: () => void; onClose: () => void }) {
  const written = new Date(entry.createdAt);
  const [text, setText] = useState(entry.notes);
  const [day, setDay] = useState(localDay(written));
  const [precision, setPrecision] = useState<'day' | 'month'>('day');
  const [error, setError] = useState('');
  const [keepPhoto, setKeepPhoto] = useState(Boolean(entry.photoPath));
  const [newPhoto, setNewPhoto] = useState<File | null>(null);
  const preview = usePreview(newPhoto);
  const [saving, setSaving] = useState(false);
  const update = useUpdateSewingProjectEntry();
  const persist = async (): Promise<boolean> => {
    const fail = (message: string) => { setError(message); return false; };
    if (!text.trim()) return fail('Write a note first.');
    if (text.length > 2000) return fail(tooLong);
    if (!day || precision !== 'day') return fail('Choose the day you wrote this note.');
    if (day > localDay(new Date())) return fail('The date can’t be in the future.');
    const data: SaveSewingProjectEntry = { notes: text.trim() };
    if (day !== localDay(written)) {
      // Keep the time of day so notes written on the same day stay in order.
      const [year, month, date] = day.split('-').map(Number);
      const moved = new Date(written);
      moved.setFullYear(year, month - 1, date);
      data.createdAt = moved.toISOString();
    }
    setError('');
    setSaving(true);
    try {
      if (newPhoto) {
        const uploaded = await uploadNotePhoto(project.id, newPhoto);
        if ('error' in uploaded) return fail(uploaded.error);
        data.photoPath = uploaded.photoPath;
      } else if (entry.photoPath && !keepPhoto) {
        data.photoPath = null;
      }
      await update.mutateAsync({ sewingProjectId: project.id, entryId: entry.id, data });
    } catch {
      return fail('Your changes didn’t save this time. Please try again.');
    } finally {
      setSaving(false);
    }
    onSaved();
    return true;
  };
  useNoteEditor(entry.id, { dirty: () => text !== entry.notes || day !== localDay(written) || precision !== 'day' || Boolean(newPhoto) || keepPhoto !== Boolean(entry.photoPath), save: persist });
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (await persist()) onClose();
  };
  return <form className="progress-form note-edit-form loom-card" onSubmit={submit} noValidate data-testid={`form-edit-note-${entry.id}`}>
    <div className="field-block"><label htmlFor={`edit-sewing-note-${entry.id}`}>What did you work on?</label><textarea id={`edit-sewing-note-${entry.id}`} rows={3} value={text} onChange={(event) => setText(event.target.value)} data-testid="input-edit-note"/></div>
    <DateWheelField id={`edit-sewing-note-date-${entry.id}`} label="Date" value={day} precision={precision} onValueChange={setDay} onPrecisionChange={setPrecision} testId="input-edit-note-date"/>
    <NotePhotoField id={`edit-sewing-note-photo-${entry.id}`} current={entry.photoPath && keepPhoto ? sewingNotePhotoUrl(project.id, entry.id) : undefined} newPhoto={newPhoto} preview={preview} onPick={setNewPhoto} onRemove={() => setKeepPhoto(false)}/>
    {error && <p className="mutation-error" role="alert">{error}</p>}
    <div className="form-actions"><button type="button" className="button button-quiet" onClick={onClose} data-testid="button-cancel-edit-note">Cancel</button><button type="submit" className="button button-primary" disabled={saving} data-testid="button-save-edit-note">{saving ? 'Saving…' : 'Save changes'} <ArrowRight size={15}/></button></div>
  </form>;
}
