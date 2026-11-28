import React, { useEffect, useState, useCallback } from 'react';
import ForgeReconciler, {
  Box,
  Button,
  DonutChart,
  DynamicTable,
  Em,
  EmptyState,
  Heading,
  Inline,
  Link,
  SectionMessage,
  Spinner,
  Stack,
  Tab,
  TabList,
  TabPanel,
  Tabs,
  Text,
  Toggle,
  Label,
  User,
  xcss,
} from '@forge/react';
import { invoke } from '@forge/bridge';
import { StatusLozenge, StatTile, relative, shortDate, isActive, STATUS_LABEL } from './common';

const DAY = 86400000;

const head = {
  cells: [
    { key: 'issue', content: 'Issue', isSortable: true },
    { key: 'promise', content: 'Promise' },
    { key: 'owner', content: 'Who', width: 18 },
    { key: 'due', content: 'Due', isSortable: true, width: 16 },
    { key: 'status', content: 'Status', isSortable: true, width: 12 },
  ],
};

const rowsOf = (list) =>
  list.map((p) => ({
    key: p.id,
    cells: [
      { key: p.issueKey, content: <Link href={`/browse/${p.issueKey}`}>{p.issueKey}</Link> },
      {
        key: 'promise',
        content: (
          <Stack space="space.050">
            <Text>
              <Em>“{p.sentence}”</Em>
            </Text>
            <Text size="small" color="color.text.subtlest">
              {p.summary}
            </Text>
          </Stack>
        ),
      },
      { key: p.ownerId, content: <User accountId={p.ownerId} /> },
      {
        key: p.dueAt,
        content: (
          <Stack space="space.0">
            <Text>{shortDate(p.dueAt)}</Text>
            {isActive(p) ? (
              <Text size="small" color={p.status === 'late' ? 'color.text.danger' : 'color.text.subtle'}>
                {relative(p.dueAt)}
              </Text>
            ) : null}
          </Stack>
        ),
      },
      { key: p.status, content: <StatusLozenge status={p.status} /> },
    ],
  }));

const Table = ({ list, empty }) => (
  <DynamicTable head={head} rows={rowsOf(list)} rowsPerPage={10} defaultSortKey="due" defaultSortOrder="ASC" emptyView={<Text>{empty}</Text>} />
);

const panel = xcss({ paddingTop: 'space.200' });

const App = () => {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [scanning, setScanning] = useState(false);
  const [scanResult, setScanResult] = useState(null);

  const load = useCallback(() => {
    invoke('projectBoard')
      .then(setData)
      .catch((e) => setError(e.message || String(e)));
  }, []);
  useEffect(load, [load]);

  const scan = async () => {
    setScanning(true);
    try {
      setScanResult(await invoke('scanProject', { days: 60 }));
      load();
    } catch (e) {
      setError(e.message || String(e));
    } finally {
      setScanning(false);
    }
  };

  const toggleReminders = async () => {
    const settings = await invoke('saveSettings', { reminders: !data.settings.reminders });
    setData({ ...data, settings });
  };

  if (error) return <SectionMessage appearance="error"><Text>{error}</Text></SectionMessage>;
  if (!data) return <Spinner size="large" label="Loading promise board" />;

  const now = Date.now();
  const { stats, promises } = data;
  const late = promises.filter((p) => p.status === 'late');
  const soon = promises.filter((p) => p.status === 'open' && p.dueAt - now < 2 * DAY);
  const open = promises.filter((p) => p.status === 'open');
  const mine = promises.filter((p) => isActive(p) && p.ownerId === data.me);
  const settled = promises.filter((p) => !isActive(p)).sort((a, b) => b.dueAt - a.dueAt);

  const chart = Object.keys(STATUS_LABEL)
    .map((s) => [STATUS_LABEL[s], promises.filter((p) => p.status === s).length])
    .filter(([, n]) => n > 0);

  return (
    <Stack space="space.300">
      <Stack space="space.100">
        <Heading size="large">Promise board</Heading>
        <Text color="color.text.subtle">
          Every "I'll do it by Friday" written in {data.projectKey} comments, tracked until it is kept, renegotiated or missed.
        </Text>
      </Stack>

      {promises.length === 0 ? (
        <EmptyState
          header="No promises tracked yet"
          description="New comments are picked up automatically. Scan the last 60 days to start with what your team already promised."
          primaryAction={
            <Button appearance="primary" onClick={scan} isDisabled={scanning}>
              {scanning ? 'Scanning comments…' : 'Scan last 60 days'}
            </Button>
          }
        />
      ) : (
        <>
          <Inline space="space.150" shouldWrap>
            <StatTile label="Reliability" value={stats.reliability == null ? '—' : `${stats.reliability}%`} tone="color.text.success" />
            <StatTile label="Open" value={stats.open} />
            <StatTile label="Due in 48h" value={stats.dueSoon} tone="color.text.warning" />
            <StatTile label="Late" value={stats.late} tone="color.text.danger" />
            <StatTile label="Kept" value={stats.kept + stats.keptLate} />
            <StatTile label="Renegotiated early" value={stats.renegotiated} tone="color.text.discovery" />
          </Inline>

          {data.overloaded.length ? (
            <SectionMessage appearance="warning" title="Promise pile-up">
              <Stack space="space.100">
                {data.overloaded.map((o) => (
                  <Inline key={o.ownerAccountId} space="space.100" alignBlock="center">
                    <User accountId={o.ownerAccountId} />
                    <Text>has {o.openPromisesNext7Days} promises due in the next 7 days. Maybe help or re-plan?</Text>
                  </Inline>
                ))}
              </Stack>
            </SectionMessage>
          ) : null}

          <Inline space="space.400" shouldWrap alignBlock="start">
            <Box xcss={xcss({ width: '320px' })}>
              <DonutChart data={chart} labelAccessor={0} valueAccessor={1} colorAccessor={0} title="All promises" height={260} />
            </Box>
            <Box xcss={xcss({ maxWidth: '420px' })}>
              <Stack space="space.100">
                <Heading size="small">How reliability works</Heading>
                <Text>Kept on time + renegotiated before the date, out of all settled promises.</Text>
                <Text>Missing a date happens. Going quiet about it is what hurts plans, so moving a date early counts as reliable.</Text>
              </Stack>
            </Box>
          </Inline>

          <Tabs id="promise-tabs">
            <TabList>
              <Tab>Late ({late.length})</Tab>
              <Tab>Due soon ({soon.length})</Tab>
              <Tab>Mine ({mine.length})</Tab>
              <Tab>All open ({open.length})</Tab>
              <Tab>Settled ({settled.length})</Tab>
            </TabList>
            <TabPanel>
              <Box xcss={panel}><Table list={late} empty="Nothing late. Nice." /></Box>
            </TabPanel>
            <TabPanel>
              <Box xcss={panel}><Table list={soon} empty="Nothing due in the next 48 hours." /></Box>
            </TabPanel>
            <TabPanel>
              <Box xcss={panel}><Table list={mine} empty="You have no active promises here." /></Box>
            </TabPanel>
            <TabPanel>
              <Box xcss={panel}><Table list={open} empty="No open promises." /></Box>
            </TabPanel>
            <TabPanel>
              <Box xcss={panel}><Table list={settled} empty="Nothing settled yet." /></Box>
            </TabPanel>
          </Tabs>
        </>
      )}

      <Stack space="space.100">
        <Heading size="small">Settings</Heading>
        <Inline space="space.100" alignBlock="center">
          <Toggle id="reminders" isChecked={!!data.settings.reminders} onChange={toggleReminders} />
          <Label labelFor="reminders">Post a friendly heads-up comment {data.settings.reminderHours}h before a promise is due</Label>
        </Inline>
        <Inline space="space.100" alignBlock="center">
          <Button onClick={scan} isDisabled={scanning}>
            {scanning ? 'Scanning comments…' : 'Rescan last 60 days'}
          </Button>
          {scanResult ? (
            <Text size="small" color="color.text.subtle">
              Scanned {scanResult.issuesScanned} issues, found {scanResult.promisesAdded} new promises.
            </Text>
          ) : null}
        </Inline>
      </Stack>
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
