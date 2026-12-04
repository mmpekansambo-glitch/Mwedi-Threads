import { useEffect, useRef, useState } from 'react';
import { Feather } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  getGetSewingOverviewQueryKey, getGetSewingProjectQueryKey, getGetSewingProjectsQueryKey, getGetStashFabricsQueryKey,
  setSewingProjectCardPhoto, setSewingProjectTotals, useDeleteSewingProject, useGetSewingProject, useUpdateSewingProject, useUpdateStashFabric,
} from '@workspace/api-client-react';
import type { ProjectStatus, ProjectTotals, SewingProject, SewingStage, StashFabric } from '@workspace/api-client-react';
import { UsedUpNudge, fabricArchive, fabricUsedUp } from '@/components/ArchiveNudge';
import { ErrorState, LoadingState, LoomButton, LoomText, SignedInGate, StatusChip, fonts } from '@/components/loom';
import { FabricPhoto, fabricName } from '@/components/FabricFields';
import { MachineSettingsList, SewingCardArt, sewingCardHasArt, amountLeft, fabricAmount, needleLabel, sewingStages, stageChange, stageIndex } from '@/components/SewingFields';
import { ToolThumb, toolDetails } from '@/components/SewingTools';
import { NeedsPhotoTag } from '@/components/SewingSupplies';
import { ColorDot, generalColors } from '@/components/YarnFields';
import { SewingJournal } from '@/components/SewingJournal';
import { CardPhotoButton } from '@/components/ProgressNote';
import { FinishUpPrompt, HoursRow, SpendRow } from '@/components/ProjectTotals';
import { useCrafts } from '@/components/Crafts';
import { BarAction, FloatingBar, NameTile, PinnedSwatch } from '@/components/paper';
import { useSewingColors } from '@/hooks/useColors';

// What's still in the stash: a blank amount left means all of it.
function fabricLeft(fabric: Pick<StashFabric, 'amount' | 'amountLeft'>): number | null {
  return fabric.amountLeft ?? fabric.amount;
}

// After a project is finished, offers to take the fabric it used off what's left.
function FabricLeftPrompt({ project, onDone }: { project: SewingProject; onDone: () => void }) {
  const colors = useSewingColors();
  const client = useQueryClient();
  const updateFabric = useUpdateStashFabric();
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  // Fabric this project used the last of gets a gentle offer to archive it.
  const [finished, setFinished] = useState<StashFabric[] | null>(null);
  const changes = project.fabrics.filter((item) => item.amountUsed !== null && fabricLeft(item.fabric) !== null && !item.fabric.archivedAt);
  if (finished) {
    return (
      <View>
        {finished.map((fabric) => <UsedUpNudge key={fabric.id} item={fabric} kind={fabricArchive} onDone={() => {
          const rest = finished.filter((item) => item.id !== fabric.id);
          setFinished(rest);
          if (!rest.length) onDone();
        }} />)}
      </View>
    );
  }
  if (!changes.length) return null;
  const apply = async () => {
    setSaving(true);
    setFailed(false);
    try {
      const saved = await Promise.all(changes.map((item) => updateFabric.mutateAsync({ fabricId: item.stashFabricId, data: { amountLeft: amountLeft(fabricLeft(item.fabric)!, item.amountUsed!) } })));
      void client.invalidateQueries({ queryKey: getGetStashFabricsQueryKey() });
      void client.invalidateQueries({ queryKey: getGetSewingProjectQueryKey(project.id) });
      void client.invalidateQueries({ queryKey: getGetSewingOverviewQueryKey() });
      const usedUp = saved.filter((fabric) => fabricUsedUp(fabric));
      if (usedUp.length) setFinished(usedUp);
      else onDone();
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  };
  return (
    <View style={[styles.prompt, { backgroundColor: colors.warningWash, borderColor: colors.warningBorder }]} testID="prompt-fabric-left">
      <LoomText style={{ color: colors.warningText, fontFamily: fonts.semibold, fontSize: 15 }}>Take the fabric you used off what’s left?</LoomText>
      {changes.map((item) => (
        <LoomText key={item.stashFabricId} style={{ color: colors.warningText, fontSize: 14, marginTop: 4 }}>
          {fabricName(item.fabric)}: {fabricAmount(fabricLeft(item.fabric), item.fabric.unit)} left → {fabricAmount(amountLeft(fabricLeft(item.fabric)!, item.amountUsed!), item.fabric.unit)}
        </LoomText>
      ))}
      {failed ? <LoomText accessibilityRole="alert" style={{ color: colors.destructive, fontSize: 14, marginTop: 6 }}>We could not update your stash just now. Please try again.</LoomText> : null}
      <View style={styles.promptActions}>
        <LoomButton title="Not now" variant="quiet" onPress={onDone} testID="button-keep-stash" />
        <LoomButton title="Update stash" onPress={() => { void apply(); }} busy={saving} testID="button-update-stash" />
      </View>
    </View>
  );
}

function SewingProjectView({ project }: { project: SewingProject }) {
  const colors = useSewingColors();
  const insets = useSafeAreaInsets();
  const client = useQueryClient();
  const currency = useCrafts().data?.currency ?? 'USD';
  const { finished } = useLocalSearchParams<{ finished?: string }>();
  const update = useUpdateSewingProject();
  const remove = useDeleteSewingProject();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const scroller = useRef<ScrollView>(null);
  const noteInput = useRef<TextInput>(null);
  const journalY = useRef(0);
  const [prompt, setPrompt] = useState(finished === '1');
  const [finishUp, setFinishUp] = useState(finished === '1');
  const saveTotals = (data: ProjectTotals) => setSewingProjectTotals(project.id, data).then((saved) => {
    client.setQueryData<SewingProject>(getGetSewingProjectQueryKey(project.id), (old) => (old ? { ...old, totalSpendCents: saved.totalSpendCents ?? null, hoursSpent: saved.hoursSpent ?? null } : old));
  });
  // Finishing here or in the edit form brings up the stash prompt.
  const lastStatus = useRef(project.status);
  useEffect(() => {
    if (project.status === 'completed' && lastStatus.current !== 'completed') { setPrompt(true); setFinishUp(true); }
    lastStatus.current = project.status;
  }, [project.status]);

  const refresh = (saved: SewingProject) => {
    client.setQueryData(getGetSewingProjectQueryKey(saved.id), saved);
    void client.invalidateQueries({ queryKey: getGetSewingProjectsQueryKey() });
    void client.invalidateQueries({ queryKey: getGetSewingOverviewQueryKey() });
  };
  const [cardMessage, setCardMessage] = useState('');
  // Puts a fabric's print on the project card, or takes it off.
  const pickCardFabric = (fabricId: string | null) => {
    setCardMessage('');
    setSewingProjectCardPhoto(project.id, { cardPhotoEntryId: null, cardPhotoFabricId: fabricId }).then(() => {
      void client.invalidateQueries({ queryKey: getGetSewingProjectQueryKey(project.id) });
      void client.invalidateQueries({ queryKey: getGetSewingProjectsQueryKey() });
      void client.invalidateQueries({ queryKey: getGetSewingOverviewQueryKey() });
    }, () => setCardMessage('We could not change the card photo. Please try again.'));
  };
  const change = (data: { stage?: SewingStage; status?: ProjectStatus }) => update.mutate({ sewingProjectId: project.id, data }, { onSuccess: refresh });
  const pickStage = (stage: SewingStage) => change(stageChange(project, stage));
  const deleteProject = () => remove.mutate({ sewingProjectId: project.id }, {
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: getGetSewingProjectsQueryKey() });
      void client.invalidateQueries({ queryKey: getGetSewingOverviewQueryKey() });
      router.back();
    },
  });
  const current = stageIndex(project.stage);
  const facts = [['Pattern', project.patternName], ['Designer', project.patternDesigner], ['Size made', project.sizeMade], ['Needle', needleLabel(project)]].filter(([, value]) => value);
  const threadLabel = generalColors.find((item) => item.value === project.threadColor)?.label;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={[styles.nav, { paddingTop: insets.top + 9 }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => router.back()} style={styles.navText} testID="button-back"><LoomText serif style={[styles.navWord, { color: colors.primaryText }]}>Back</LoomText></Pressable>
        <View style={styles.navActions}>
          <Pressable accessibilityRole="button" accessibilityLabel="Edit project" onPress={() => router.push({ pathname: '/sewing/new', params: { id: project.id } })} style={styles.navText} testID="button-edit-sewing-project"><LoomText serif style={[styles.navWord, { color: colors.primaryText }]}>Edit</LoomText></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Delete project" onPress={() => setConfirmDelete(true)} style={styles.navText} testID="button-delete-sewing-project"><LoomText serif style={[styles.navWord, { color: colors.destructive }]}>Delete</LoomText></Pressable>
        </View>
      </View>
      <ScrollView ref={scroller} contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 110 }]}>
        {confirmDelete ? (
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.destructive }]}>
            <LoomText style={{ color: colors.foreground, fontFamily: fonts.semibold, fontSize: 15 }}>Delete this project?</LoomText>
            <LoomText style={{ color: colors.mutedForeground, fontSize: 14, marginTop: 4 }}>Your fabric stays in your stash.</LoomText>
            <View style={styles.promptActions}>
              <LoomButton title="Cancel" variant="quiet" onPress={() => setConfirmDelete(false)} />
              <LoomButton title="Delete project" variant="danger" onPress={deleteProject} busy={remove.isPending} testID="button-confirm-delete-sewing-project" />
            </View>
          </View>
        ) : null}
        {finishUp && project.status === 'completed' ? <FinishUpPrompt sewing hours={project.hoursSpent} cents={project.totalSpendCents} currency={currency} onSaveHours={(hours) => saveTotals({ hoursSpent: hours })} onSaveSpend={(cents) => saveTotals({ totalSpendCents: cents })} onDone={() => setFinishUp(false)} /> : null}
        {prompt && project.status === 'completed' ? <FabricLeftPrompt project={project} onDone={() => setPrompt(false)} /> : null}
        <View style={styles.heading}>
          <View style={{ flex: 1 }}>
            <LoomText serif accessibilityRole="header" style={[styles.title, { color: colors.foreground }]}>{project.title}</LoomText>
            <View style={styles.statusRow}>
              <StatusChip status={project.status} />
              {project.completedAt ? <LoomText style={{ color: colors.mutedForeground, fontSize: 14 }}>Finished {new Date(`${project.completedAt}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</LoomText> : null}
            </View>
          </View>
          <PinnedSwatch colors={colors} tilt={2} pin={3} style={styles.pinned}>
            {sewingCardHasArt(project)
              ? <SewingCardArt project={project} style={{ width: 92, height: 92 }} />
              : <NameTile name={project.title} craft="sewing" size={92} />}
          </PinnedSwatch>
        </View>
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.stages} accessibilityRole="radiogroup" accessibilityLabel="Stage">
            {sewingStages.map((item, index) => {
              const done = project.status === 'completed' || index < current;
              const isCurrent = project.status !== 'completed' && project.status !== 'planning' && index === current;
              return (
                <Pressable key={item.value} accessibilityRole="radio" accessibilityState={{ checked: isCurrent, disabled: project.status === 'completed' }} accessibilityHint={isCurrent ? 'Tap again to uncheck this stage' : undefined} disabled={update.isPending || project.status === 'completed'} onPress={() => pickStage(item.value)} style={[styles.stage, { borderColor: isCurrent ? colors.primary : colors.border, backgroundColor: isCurrent ? colors.selectedWash : colors.card }]} testID={`button-stage-${item.value}`}>
                  <View style={[styles.stageDot, { backgroundColor: done ? colors.primary : colors.selectedWash, borderColor: isCurrent ? colors.primary : 'transparent' }]}>
                    {done ? <Feather name="check" size={12} color={colors.primaryForeground} /> : <LoomText style={{ fontSize: 12, color: isCurrent ? colors.primaryText : colors.mutedForeground, fontFamily: fonts.bold }}>{index + 1}</LoomText>}
                  </View>
                  <LoomText style={{ fontSize: 13, fontFamily: fonts.bold, color: isCurrent ? colors.foreground : colors.mutedForeground }}>{item.label}</LoomText>
                </Pressable>
              );
            })}
          </View>
          {project.status === 'completed'
            ? <LoomButton title="Reopen project" variant="secondary" onPress={() => change({ status: 'in_progress' })} busy={update.isPending} testID="button-reopen-sewing-project" />
            : <LoomButton title="Mark finished" icon="check" onPress={() => change({ status: 'completed' })} busy={update.isPending} testID="button-finish-sewing-project" />}
          {update.isError ? <LoomText accessibilityRole="alert" style={{ color: colors.destructive, fontSize: 14, marginTop: 8 }}>We could not save that just now. Please try again.</LoomText> : null}
          {facts.length || threadLabel ? (
            <View style={styles.facts}>
              {facts.map(([label, value]) => (
                <View key={label}>
                  <LoomText style={{ color: colors.mutedForeground, fontSize: 13, fontFamily: fonts.bold }}>{label}</LoomText>
                  <LoomText style={{ color: colors.foreground, fontSize: 16 }}>{value}</LoomText>
                </View>
              ))}
              {threadLabel ? (
                <View>
                  <LoomText style={{ color: colors.mutedForeground, fontSize: 13, fontFamily: fonts.bold }}>Thread color</LoomText>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><ColorDot color={project.threadColor} noun="thread" /><LoomText style={{ color: colors.foreground, fontSize: 16 }}>{threadLabel}</LoomText></View>
                </View>
              ) : null}
            </View>
          ) : null}
          <View style={{ marginTop: 14 }}>
            {project.status === 'completed' ? <HoursRow sewing hours={project.hoursSpent} onSave={(hours) => saveTotals({ hoursSpent: hours })} /> : null}
            <SpendRow sewing cents={project.totalSpendCents} currency={currency} onSave={(cents) => saveTotals({ totalSpendCents: cents })} />
          </View>
          <MachineSettingsList settings={project.machineSettings} />
          {([['Fit changes', project.fitChanges], ['Notes', project.notes]] as const).map(([label, value]) => value ? (
            <View key={label} style={{ marginTop: 14 }}>
              <LoomText style={{ color: colors.mutedForeground, fontSize: 13, fontFamily: fonts.bold }}>{label}</LoomText>
              <LoomText style={{ color: colors.foreground, fontSize: 16, lineHeight: 23 }}>{value}</LoomText>
            </View>
          ) : null)}
        </View>
        <View onLayout={(event) => { journalY.current = event.nativeEvent.layout.y; }}><SewingJournal project={project} inputRef={noteInput} /></View>
        <LoomText serif style={[styles.section, { color: colors.foreground }]}>Supplies</LoomText>
        {!project.fabrics.length && !project.tools.length ? <LoomText style={{ color: colors.mutedForeground, fontSize: 15 }}>No supplies on this project yet.</LoomText> : null}
        {project.fabrics.length ? <LoomText style={[styles.supplyGroup, { color: colors.primaryText }]}>FABRIC</LoomText> : null}
        {project.fabrics.map((item) => (
          <Pressable key={item.stashFabricId} accessibilityRole="button" onPress={() => router.push({ pathname: '/fabric/[id]', params: { id: item.stashFabricId } })} style={[styles.fabric, { backgroundColor: colors.card, borderColor: colors.border }]} testID={`project-fabric-${item.stashFabricId}`}>
            <FabricPhoto fabric={item.fabric} index={0} style={[styles.fabricPhoto, { backgroundColor: colors.selectedWash }]} />
            <View style={{ flex: 1 }}>
              <LoomText style={{ color: colors.foreground, fontFamily: fonts.semibold, fontSize: 16 }}>{fabricName(item.fabric)}</LoomText>
              {item.fabric.photoCount === 0 ? <NeedsPhotoTag /> : null}
              {item.amountUsed !== null ? <LoomText style={{ color: colors.primaryText, fontSize: 14, fontFamily: fonts.semibold }}>Uses {fabricAmount(item.amountUsed, item.fabric.unit)}</LoomText> : null}
              {item.fabric.photoCount !== 0 ? <CardPhotoButton sewing chosen={project.cardPhotoFabricId === item.stashFabricId} onPress={() => pickCardFabric(project.cardPhotoFabricId === item.stashFabricId ? null : item.stashFabricId)} testID={`button-card-fabric-${item.stashFabricId}`} /> : null}
            </View>
            <Feather name="chevron-right" size={18} color={colors.mutedForeground} />
          </Pressable>
        ))}
        {cardMessage ? <LoomText accessibilityRole="alert" style={{ color: colors.destructive, fontSize: 15, marginBottom: 8 }}>{cardMessage}</LoomText> : null}
        {project.tools.length ? <LoomText style={[styles.supplyGroup, { color: colors.primaryText }]}>NOTIONS AND TOOLS</LoomText> : null}
        {project.tools.map((tool) => (
          <Pressable key={tool.id} accessibilityRole="button" onPress={() => router.push({ pathname: '/tools/[id]', params: { id: tool.id } })} style={[styles.fabric, { backgroundColor: colors.card, borderColor: colors.border }]} testID={`project-tool-${tool.id}`}>
            <ToolThumb tool={tool} size={52} />
            <View style={{ flex: 1 }}>
              <LoomText style={{ color: colors.foreground, fontFamily: fonts.semibold, fontSize: 16 }}>{tool.name}</LoomText>
              {toolDetails(tool) ? <LoomText style={{ color: colors.mutedForeground, fontSize: 13 }}>{toolDetails(tool)}</LoomText> : null}
            </View>
            <Feather name="chevron-right" size={18} color={colors.mutedForeground} />
          </Pressable>
        ))}
      </ScrollView>
      <FloatingBar colors={colors} label={`${project.title} · ${project.status === 'completed' ? 'Finished' : sewingStages[current]?.label ?? ''}`}>
        {project.status !== 'completed' ? (current < sewingStages.length - 1
          ? <BarAction title={`${sewingStages[current]?.label} done`} colors={colors} onPress={() => pickStage(sewingStages[current + 1]!.value)} testID="button-bar-next-stage" />
          : <BarAction title="Mark finished" colors={colors} onPress={() => change({ status: 'completed' })} testID="button-bar-finish" />) : null}
        <BarAction title="Add a note" strong colors={colors} onPress={() => { scroller.current?.scrollTo({ y: Math.max(0, journalY.current - 12), animated: true }); setTimeout(() => noteInput.current?.focus(), 350); }} testID="button-bar-add-sewing-note" />
      </FloatingBar>
    </View>
  );
}

export default function SewingProjectScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useSewingColors();
  const query = useGetSewingProject(id);
  return (
    <SignedInGate>
      {query.data ? <SewingProjectView project={query.data} /> : (
        <View style={{ flex: 1, justifyContent: 'center', padding: 20, backgroundColor: colors.background }}>
          {query.isError ? <ErrorState onRetry={() => void query.refetch()} /> : <LoadingState label="Finding this project…" />}
        </View>
      )}
    </SignedInGate>
  );
}

const styles = StyleSheet.create({
  supplyGroup: { fontFamily: fonts.bold, fontSize: 12, letterSpacing: 0.7, marginTop: 6, marginBottom: 8 },
  screen: { flex: 1 },
  nav: { minHeight: 48, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  navText: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 2 },
  navWord: { fontSize: 19 },
  navActions: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  heading: { flexDirection: 'row', alignItems: 'flex-start', gap: 14, marginBottom: 16 },
  pinned: { width: 118, padding: 6, paddingTop: 10, marginTop: 6 },
  content: { width: '100%', maxWidth: 650, alignSelf: 'center', padding: 20 },
  card: { borderWidth: 0, borderRadius: 3, padding: 17, marginBottom: 14 },
  title: { fontSize: 36, lineHeight: 40, letterSpacing: -0.4 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10 },
  stages: { flexDirection: 'row', gap: 5, marginBottom: 14 },
  stage: { flex: 1, borderWidth: 1, borderRadius: 2, paddingVertical: 9, alignItems: 'center', gap: 5 },
  stageDot: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: 22, marginTop: 16 },
  section: { fontSize: 24, marginTop: 8, marginBottom: 10 },
  fabric: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 0, borderRadius: 3, padding: 9, marginBottom: 10 },
  fabricPhoto: { width: 72, height: 72, borderRadius: 2 },
  prompt: { borderWidth: 1, borderRadius: 14, padding: 14, marginBottom: 14 },
  promptActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 10 },
});
