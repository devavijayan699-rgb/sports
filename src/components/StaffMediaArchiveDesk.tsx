import { useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Archive,
  Camera,
  CheckCircle2,
  Eye,
  EyeOff,
  Image as ImageIcon,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { apiClient, type StaffWorkspacePayload } from '../services/apiClient';
import type { House, HouseId, MediaStory } from '../domain/types';

interface StaffMediaArchiveDeskProps {
  token: string;
  workspace: StaffWorkspacePayload;
  houses: House[];
  onRefresh: () => Promise<void>;
}

const MAX_CLIENT_FILE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

const MEDIA_CATEGORIES: MediaStory['category'][] = [
  'Athletics',
  'Team Sports',
  'Ceremonies',
  'House Spirit',
  'Archive Highlight',
];

export function StaffMediaArchiveDesk({
  token,
  workspace,
  houses,
  onRefresh,
}: StaffMediaArchiveDeskProps) {
  const isAdmin = workspace.user.role === 'admin';

  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Media upload form state
  const [collection, setCollection] = useState<'current' | 'archive'>('archive');
  const [editionYear, setEditionYear] = useState('2025');
  const [editionLabel, setEditionLabel] = useState('Invictus 1.0 (2025)');
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [category, setCategory] = useState<MediaStory['category']>('Archive Highlight');
  const [houseId, setHouseId] = useState<string>('');
  const [credit, setCredit] = useState('');
  const [consentVerified, setConsentVerified] = useState(false);
  const [isDemo, setIsDemo] = useState(false);
  const [publishNow, setPublishNow] = useState(false);
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [fileInputKey, setFileInputKey] = useState(0);

  // Queue filter
  const [queueFilter, setQueueFilter] = useState<'all' | 'current' | 'archive'>('all');

  // Past edition ledger form state
  const [editionName, setEditionName] = useState('');
  const [pastYear, setPastYear] = useState('2025');
  const [championHouse, setChampionHouse] = useState('');
  const [runnerUpHouse, setRunnerUpHouse] = useState('');
  const [highlights, setHighlights] = useState('');
  const [verifiedArchive, setVerifiedArchive] = useState(true);
  const [archiveIsDemo, setArchiveIsDemo] = useState(false);
  const [publishArchiveNow, setPublishArchiveNow] = useState(isAdmin);

  const runAction = async (fn: () => Promise<void>, successText: string) => {
    setFeedback(null);
    setBusy(true);
    try {
      await fn();
      setFeedback({ type: 'success', text: successText });
      await onRefresh();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Action failed.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleCollectionChange = (next: 'current' | 'archive') => {
    setCollection(next);
    if (next === 'archive') {
      setEditionYear('2025');
      setEditionLabel('Invictus 1.0 (2025)');
      setCategory('Archive Highlight');
    } else {
      setEditionYear('2026');
      setEditionLabel('Invictus 2.0 (2026)');
      setCategory('Athletics');
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    setFeedback(null);
    const file = e.target.files?.[0];
    if (!file) {
      setImageDataUrl(null);
      setSelectedFileName(null);
      return;
    }
    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      setFeedback({
        type: 'error',
        text: 'Only JPEG, PNG, and WebP photos are supported.',
      });
      setImageDataUrl(null);
      setSelectedFileName(null);
      return;
    }
    if (file.size > MAX_CLIENT_FILE_BYTES) {
      setFeedback({
        type: 'error',
        text: 'Selected image exceeds the 5 MB upload limit.',
      });
      setImageDataUrl(null);
      setSelectedFileName(null);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageDataUrl(reader.result);
        setSelectedFileName(file.name);
      }
    };
    reader.onerror = () => {
      setFeedback({
        type: 'error',
        text: 'Unable to read the selected image file.',
      });
    };
    reader.readAsDataURL(file);
  };

  const handleMediaSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await runAction(
      async () => {
        await apiClient.createMediaStory(token, {
          title,
          caption,
          collection,
          editionYear: Number(editionYear) || (collection === 'archive' ? 2025 : 2026),
          editionLabel:
            editionLabel.trim() ||
            (collection === 'archive'
              ? `Invictus 1.0 (${editionYear || '2025'})`
              : 'Invictus 2.0 (2026)'),
          category,
          houseId: houseId ? (houseId as HouseId) : null,
          credit: credit.trim() || undefined,
          consentVerified,
          isDemo,
          publishNow: isAdmin ? publishNow : false,
          imageDataUrl: imageDataUrl ?? undefined,
        });
        setTitle('');
        setCaption('');
        setHouseId('');
        setCredit('');
        setConsentVerified(false);
        setIsDemo(false);
        setPublishNow(false);
        setImageDataUrl(null);
        setSelectedFileName(null);
        setFileInputKey((k) => k + 1);
      },
      isAdmin && publishNow
        ? 'Photo uploaded and published to the public gallery.'
        : 'Photo uploaded as draft. An Administrator must verify consent and publish it before it appears publicly.',
    );
  };

  const handleArchiveEditionSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await runAction(
      async () => {
        await apiClient.createArchiveEdition(token, {
          editionName,
          year: Number(pastYear),
          championHouse,
          runnerUpHouse: runnerUpHouse.trim() || undefined,
          highlights,
          verified: archiveIsDemo ? false : verifiedArchive,
          isDemo: archiveIsDemo,
          publishNow: isAdmin ? publishArchiveNow : false,
        });
        setEditionName('');
        setChampionHouse('');
        setRunnerUpHouse('');
        setHighlights('');
        setArchiveIsDemo(false);
      },
      isAdmin && publishArchiveNow
        ? 'Past edition record saved and published to the Historical Archive.'
        : 'Past edition record saved as draft for Administrator review.',
    );
  };

  const filteredMedia = workspace.mediaStories.filter((item) => {
    if (queueFilter === 'all') return true;
    return item.collection === queueFilter;
  });

  const getHouseName = (id?: HouseId | null) =>
    id ? houses.find((h) => h.id === id)?.name ?? id : 'All Houses';

  return (
    <div className="space-y-8">
      {feedback && (
        <p
          role="status"
          className={`text-sm p-3.5 ${
            feedback.type === 'success'
              ? 'bg-[#F4F0FA] text-[#14101F]'
              : 'bg-red-50 text-red-900'
          }`}
        >
          {feedback.text}
        </p>
      )}

      {/* SECTION 1: PHOTO UPLOAD & PREVIOUS-YEAR MEDIA SUBMISSION (P16 & P13) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <section className="lg:col-span-5 bg-[#F4F0FA] p-6 space-y-5">
          <div>
            <p className="text-xs font-medium lowercase text-[#4A4458]">
              Media &amp; Historical Photos · P16 / P13 / Q02
            </p>
            <h2 className="font-display text-2xl font-extrabold text-[#14101F] mt-0.5">
              Upload Event or Previous-Year Photo
            </h2>
            <p className="text-xs text-[#4A4458] mt-1">
              Upload verified JPEG, PNG, or WebP photos (max 5 MB) for the 2026
              Invictus 2.0 gallery or the Previous Year Sports Archive.
            </p>
          </div>

          <form onSubmit={handleMediaSubmit} className="space-y-4">
            {/* Collection selector */}
            <div>
              <span className="block text-xs font-semibold text-[#4A4458] mb-1.5">
                Target Gallery Collection
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleCollectionChange('archive')}
                  className={`px-3 py-2 text-xs font-semibold text-left transition-colors cursor-pointer ${
                    collection === 'archive'
                      ? 'bg-[#553C9A] text-[#FFFFFF]'
                      : 'bg-[#FFFFFF] text-[#4A4458] hover:text-[#14101F]'
                  }`}
                >
                  Previous Year Archive
                </button>
                <button
                  type="button"
                  onClick={() => handleCollectionChange('current')}
                  className={`px-3 py-2 text-xs font-semibold text-left transition-colors cursor-pointer ${
                    collection === 'current'
                      ? 'bg-[#553C9A] text-[#FFFFFF]'
                      : 'bg-[#FFFFFF] text-[#4A4458] hover:text-[#14101F]'
                  }`}
                >
                  Invictus 2.0 (2026)
                </button>
              </div>
            </div>

            {/* File upload input + live preview */}
            <div className="space-y-2">
              <label
                htmlFor="media-photo-file"
                className="block text-xs font-semibold text-[#4A4458]"
              >
                Photo File (JPEG, PNG, WebP · Max 5 MB)
              </label>
              <div className="p-3.5 bg-[#FFFFFF] space-y-3">
                <input
                  key={fileInputKey}
                  id="media-photo-file"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileChange}
                  className="block w-full text-xs text-[#4A4458] file:mr-3 file:py-1.5 file:px-3 file:border-0 file:text-xs file:font-semibold file:bg-[#553C9A] file:text-[#FFFFFF] hover:file:bg-[#814EAD] cursor-pointer"
                />
                {imageDataUrl ? (
                  <div className="space-y-2">
                    <div className="aspect-[16/10] w-full overflow-hidden bg-[#F4F0FA]">
                      <img
                        src={imageDataUrl}
                        alt="Selected upload preview"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex items-center justify-between text-xs text-[#4A4458]">
                      <span className="truncate font-mono">{selectedFileName}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setImageDataUrl(null);
                          setSelectedFileName(null);
                          setFileInputKey((k) => k + 1);
                        }}
                        className="text-red-700 hover:underline font-semibold cursor-pointer"
                      >
                        Remove file
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-[11px] text-[#4A4458] flex items-center gap-1.5">
                    <Camera className="w-3.5 h-3.5 shrink-0" />
                    Server verifies actual image magic bytes before storing.
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="media-edition-year"
                  className="block text-xs font-semibold text-[#4A4458] mb-1"
                >
                  Edition Year
                </label>
                <input
                  id="media-edition-year"
                  type="number"
                  min={1990}
                  max={2035}
                  required
                  value={editionYear}
                  onChange={(e) => setEditionYear(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#FFFFFF] text-[#14101F] font-mono focus:outline-2 focus:outline-[#553C9A]"
                />
              </div>
              <div>
                <label
                  htmlFor="media-edition-label"
                  className="block text-xs font-semibold text-[#4A4458] mb-1"
                >
                  Edition Label
                </label>
                <input
                  id="media-edition-label"
                  type="text"
                  required
                  maxLength={80}
                  value={editionLabel}
                  onChange={(e) => setEditionLabel(e.target.value)}
                  placeholder="e.g. Invictus 1.0 (2025)"
                  className="w-full px-3 py-2 text-sm bg-[#FFFFFF] text-[#14101F] focus:outline-2 focus:outline-[#553C9A]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="media-title"
                className="block text-xs font-semibold text-[#4A4458] mb-1"
              >
                Photo Title
              </label>
              <input
                id="media-title"
                type="text"
                required
                minLength={3}
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. 2025 Athletics Relay Finish at District Stadium"
                className="w-full px-3 py-2 text-sm bg-[#FFFFFF] text-[#14101F] focus:outline-2 focus:outline-[#553C9A]"
              />
            </div>

            <div>
              <label
                htmlFor="media-caption"
                className="block text-xs font-semibold text-[#4A4458] mb-1"
              >
                Caption &amp; Context
              </label>
              <textarea
                id="media-caption"
                required
                minLength={5}
                maxLength={500}
                rows={3}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Describe the moment, discipline, or historical context..."
                className="w-full px-3 py-2 text-sm bg-[#FFFFFF] text-[#14101F] focus:outline-2 focus:outline-[#553C9A]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="media-category"
                  className="block text-xs font-semibold text-[#4A4458] mb-1"
                >
                  Category
                </label>
                <select
                  id="media-category"
                  value={category}
                  onChange={(e) =>
                    setCategory(e.target.value as MediaStory['category'])
                  }
                  className="w-full px-3 py-2 text-sm bg-[#FFFFFF] text-[#14101F] focus:outline-2 focus:outline-[#553C9A]"
                >
                  {MEDIA_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="media-house"
                  className="block text-xs font-semibold text-[#4A4458] mb-1"
                >
                  Featured House (Optional)
                </label>
                <select
                  id="media-house"
                  value={houseId}
                  onChange={(e) => setHouseId(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#FFFFFF] text-[#14101F] focus:outline-2 focus:outline-[#553C9A]"
                >
                  <option value="">All Houses</option>
                  {houses.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name} ({h.group})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="media-credit"
                className="block text-xs font-semibold text-[#4A4458] mb-1"
              >
                Photographer / Archive Credit (Optional)
              </label>
              <input
                id="media-credit"
                type="text"
                maxLength={80}
                value={credit}
                onChange={(e) => setCredit(e.target.value)}
                placeholder="e.g. College Media Club"
                className="w-full px-3 py-2 text-sm bg-[#FFFFFF] text-[#14101F] focus:outline-2 focus:outline-[#553C9A]"
              />
            </div>

            {/* Governance checkboxes */}
            <div className="p-3.5 bg-[#FFFFFF] space-y-2.5 text-xs">
              <label className="flex items-start gap-2.5 text-[#14101F] cursor-pointer">
                <input
                  id="media-consent-checkbox"
                  type="checkbox"
                  checked={consentVerified}
                  onChange={(e) => setConsentVerified(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  <strong className="text-[#14101F]">
                    Media Consent Verified (Required to Publish — Q02)
                  </strong>
                  <span className="block text-[#4A4458] mt-0.5">
                    Confirm participant and institutional photo publication
                    approval has been checked.
                  </span>
                </span>
              </label>

              <label className="flex items-center gap-2.5 text-[#4A4458] cursor-pointer">
                <input
                  id="media-demo-checkbox"
                  type="checkbox"
                  checked={isDemo}
                  onChange={(e) => setIsDemo(e.target.checked)}
                />
                <span>
                  Mark as Demonstration Sample (clearly labelled, not official
                  verified record)
                </span>
              </label>

              {isAdmin && (
                <label className="flex items-center gap-2.5 text-[#14101F] font-semibold cursor-pointer">
                  <input
                    id="media-publish-now-checkbox"
                    type="checkbox"
                    checked={publishNow}
                    onChange={(e) => setPublishNow(e.target.checked)}
                  />
                  <span>Publish immediately to public gallery</span>
                </label>
              )}
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold bg-[#553C9A] text-[#FFFFFF] hover:bg-[#814EAD] transition-colors disabled:opacity-50 cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              {busy
                ? 'Uploading...'
                : isAdmin && publishNow
                  ? 'Upload & Publish Photo'
                  : 'Save to Editorial Draft Queue'}
            </button>
          </form>
        </section>

        {/* SECTION 2: MEDIA & ARCHIVE EDITORIAL QUEUE (A05) */}
        <section className="lg:col-span-7 bg-[#F4F0FA] p-6 space-y-4 flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-extrabold text-[#14101F]">
                Media &amp; Previous-Year Photo Queue ({filteredMedia.length})
              </h2>
              <p className="text-xs text-[#4A4458] mt-0.5">
                Only items with <strong>Published</strong> status and{' '}
                <strong>Consent Verified</strong> appear on the public site.
              </p>
            </div>
            <div className="inline-flex items-center gap-1 p-1 bg-[#FFFFFF] self-start">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'archive', label: 'Previous Years' },
                  { id: 'current', label: '2026 Gallery' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setQueueFilter(tab.id)}
                  className={`px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    queueFilter === tab.id
                      ? 'bg-[#553C9A] text-[#FFFFFF]'
                      : 'text-[#4A4458] hover:text-[#14101F]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3 flex-1">
            {filteredMedia.length === 0 ? (
              <div className="p-8 bg-[#FFFFFF] text-center text-sm text-[#4A4458]">
                No media items in this collection yet. Upload a photo using the
                form on the left.
              </div>
            ) : (
              filteredMedia.map((item) => (
                <article
                  key={item.id}
                  className="p-5 bg-[#FFFFFF] flex flex-col sm:flex-row gap-4 items-start"
                >
                  <div className="w-full sm:w-32 aspect-[4/3] shrink-0 overflow-hidden bg-[#F4F0FA] flex items-center justify-center">
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <ImageIcon className="w-6 h-6 text-[#4A4458]" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0 space-y-1.5">
                    <p className="text-xs font-mono text-[#4A4458]">
                      {item.collection === 'archive'
                        ? `ARCHIVE · ${item.editionLabel}`
                        : `2026 · ${item.editionLabel}`}{' '}
                      · {item.category} · {getHouseName(item.houseId)}
                      {item.isDemo ? (
                        <span className="ml-1.5 px-1.5 py-0.5 bg-[#FCB632] text-[#14101F] font-semibold">
                          DEMO SAMPLE
                        </span>
                      ) : null}
                    </p>
                    <h3 className="text-base font-bold text-[#14101F]">
                      {item.title}
                    </h3>
                    <p className="text-xs text-[#4A4458] leading-relaxed">
                      {item.caption}
                    </p>
                    <p className="text-xs font-mono pt-0.5">
                      <span
                        className={
                          item.status === 'published'
                            ? 'text-[#553C9A] font-semibold'
                            : item.status === 'archived'
                              ? 'text-[#4A4458]'
                              : 'text-[#14101F] font-semibold'
                        }
                      >
                        Status: {item.status.toUpperCase()}
                      </span>
                      {' · '}
                      <span
                        className={
                          item.consentVerified
                            ? 'text-[#553C9A]'
                            : 'text-red-700 font-semibold'
                        }
                      >
                        {item.consentVerified
                          ? 'Consent Verified'
                          : 'Consent Pending'}
                      </span>
                      {item.credit ? ` · Credit: ${item.credit}` : ''}
                    </p>

                    {isAdmin ? (
                      <div className="flex flex-wrap items-center gap-2 pt-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void runAction(
                              async () => {
                                await apiClient.updateMediaStory(token, item.id, {
                                  consentVerified: !item.consentVerified,
                                  status:
                                    item.consentVerified &&
                                    item.status === 'published'
                                      ? 'draft'
                                      : undefined,
                                });
                              },
                              !item.consentVerified
                                ? `Verified media consent for "${item.title}".`
                                : `Revoked consent for "${item.title}" (reverted to draft if published).`,
                            )
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-[#F4F0FA] text-[#14101F] hover:bg-[#E4DEF0] transition-colors cursor-pointer"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          {item.consentVerified ? 'Revoke Consent' : 'Verify Consent'}
                        </button>

                        {item.status !== 'published' ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              void runAction(
                                async () => {
                                  await apiClient.updateMediaStory(token, item.id, {
                                    status: 'published',
                                  });
                                },
                                `Published "${item.title}" to the public gallery.`,
                              )
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-[#553C9A] text-[#FFFFFF] hover:bg-[#814EAD] transition-colors cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Publish
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              void runAction(
                                async () => {
                                  await apiClient.updateMediaStory(token, item.id, {
                                    status: 'draft',
                                  });
                                },
                                `Unpublished "${item.title}" back to draft.`,
                              )
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-[#F4F0FA] text-[#14101F] hover:bg-[#E4DEF0] transition-colors cursor-pointer"
                          >
                            <EyeOff className="w-3.5 h-3.5" />
                            Unpublish
                          </button>
                        )}

                        {item.status !== 'archived' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              void runAction(
                                async () => {
                                  await apiClient.updateMediaStory(token, item.id, {
                                    status: 'archived',
                                  });
                                },
                                `Archived "${item.title}".`,
                              )
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-[#F4F0FA] text-[#14101F] hover:bg-[#E4DEF0] transition-colors cursor-pointer"
                          >
                            <Archive className="w-3.5 h-3.5" />
                            Archive
                          </button>
                        )}

                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void runAction(
                              async () => {
                                await apiClient.deleteMediaStory(token, item.id);
                              },
                              `Deleted media item "${item.title}".`,
                            )
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-red-50 text-red-900 hover:bg-red-100 cursor-pointer transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete
                        </button>
                      </div>
                    ) : (
                      <p className="text-[11px] text-[#4A4458] pt-1">
                        Administrator approval is required to publish or delete
                        media items.
                      </p>
                    )}
                  </div>
                </article>
              ))
            )}
          </div>
        </section>
      </div>

      {/* SECTION 3: PAST EDITIONS LEDGER (P13) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <section className="lg:col-span-5 bg-[#F4F0FA] p-6 space-y-4">
          <div>
            <p className="text-xs font-medium lowercase text-[#4A4458]">
              Historical Archive Ledger · P13
            </p>
            <h2 className="font-display text-2xl font-extrabold text-[#14101F] mt-0.5">
              Add Previous Edition Record
            </h2>
            <p className="text-xs text-[#4A4458] mt-1">
              Record confirmed previous-year winners and highlights (or clearly
              label demonstration samples).
            </p>
          </div>

          <form onSubmit={handleArchiveEditionSubmit} className="space-y-3.5">
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label
                  htmlFor="archive-edition-name"
                  className="block text-xs font-semibold text-[#4A4458] mb-1"
                >
                  Edition Name
                </label>
                <input
                  id="archive-edition-name"
                  type="text"
                  required
                  minLength={3}
                  maxLength={80}
                  value={editionName}
                  onChange={(e) => setEditionName(e.target.value)}
                  placeholder="e.g. Invictus 1.0"
                  className="w-full px-3 py-2 text-sm bg-[#FFFFFF] text-[#14101F] focus:outline-2 focus:outline-[#553C9A]"
                />
              </div>
              <div>
                <label
                  htmlFor="archive-year"
                  className="block text-xs font-semibold text-[#4A4458] mb-1"
                >
                  Year
                </label>
                <input
                  id="archive-year"
                  type="number"
                  required
                  min={1990}
                  max={2030}
                  value={pastYear}
                  onChange={(e) => setPastYear(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#FFFFFF] text-[#14101F] font-mono focus:outline-2 focus:outline-[#553C9A]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="archive-champion"
                  className="block text-xs font-semibold text-[#4A4458] mb-1"
                >
                  Overall Champion House
                </label>
                <input
                  id="archive-champion"
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={championHouse}
                  onChange={(e) => setChampionHouse(e.target.value)}
                  placeholder="e.g. PATRIOT (or TBA)"
                  className="w-full px-3 py-2 text-sm bg-[#FFFFFF] text-[#14101F] focus:outline-2 focus:outline-[#553C9A]"
                />
              </div>
              <div>
                <label
                  htmlFor="archive-runnerup"
                  className="block text-xs font-semibold text-[#4A4458] mb-1"
                >
                  Runner-up House (Optional)
                </label>
                <input
                  id="archive-runnerup"
                  type="text"
                  maxLength={80}
                  value={runnerUpHouse}
                  onChange={(e) => setRunnerUpHouse(e.target.value)}
                  placeholder="e.g. ROZARIO"
                  className="w-full px-3 py-2 text-sm bg-[#FFFFFF] text-[#14101F] focus:outline-2 focus:outline-[#553C9A]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="archive-highlights"
                className="block text-xs font-semibold text-[#4A4458] mb-1"
              >
                Edition Highlights &amp; Meet Records
              </label>
              <textarea
                id="archive-highlights"
                required
                minLength={5}
                maxLength={400}
                rows={3}
                value={highlights}
                onChange={(e) => setHighlights(e.target.value)}
                placeholder="Key milestones, venue highlights, or notable performances..."
                className="w-full px-3 py-2 text-sm bg-[#FFFFFF] text-[#14101F] focus:outline-2 focus:outline-[#553C9A]"
              />
            </div>

            <div className="space-y-2 text-xs text-[#4A4458]">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={verifiedArchive && !archiveIsDemo}
                  disabled={archiveIsDemo}
                  onChange={(e) => setVerifiedArchive(e.target.checked)}
                />
                <span>Verified against official Sports Committee records</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={archiveIsDemo}
                  onChange={(e) => setArchiveIsDemo(e.target.checked)}
                />
                <span>Mark as Demonstration Sample (not official history)</span>
              </label>
              {isAdmin && (
                <label className="flex items-center gap-2 font-semibold text-[#14101F] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={publishArchiveNow}
                    onChange={(e) => setPublishArchiveNow(e.target.checked)}
                  />
                  <span>Publish immediately to Historical Archive</span>
                </label>
              )}
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold bg-[#553C9A] text-[#FFFFFF] hover:bg-[#814EAD] transition-colors disabled:opacity-50 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              {isAdmin && publishArchiveNow
                ? 'Save & Publish Edition Record'
                : 'Save Edition Record as Draft'}
            </button>
          </form>
        </section>

        <section className="lg:col-span-7 bg-[#F4F0FA] p-6 space-y-4">
          <div>
            <h2 className="font-display text-2xl font-extrabold text-[#14101F]">
              Saved Past Editions ({workspace.archiveEditions.length})
            </h2>
            <p className="text-xs text-[#4A4458] mt-0.5">
              Published edition records appear in the public Historical Archive
              alongside approved previous-year photos.
            </p>
          </div>
          {workspace.archiveEditions.length === 0 ? (
            <div className="p-8 bg-[#FFFFFF] text-center text-sm text-[#4A4458]">
              No past edition records added yet. Add verified Invictus 1.0
              records when confirmed by the committee.
            </div>
          ) : (
            <div className="space-y-3">
              {workspace.archiveEditions.map((ed) => (
                <article
                  key={ed.id}
                  className="p-5 bg-[#FFFFFF] flex flex-col sm:flex-row sm:items-start justify-between gap-4"
                >
                  <div className="space-y-1">
                    <p className="text-xs font-mono text-[#4A4458]">
                      {ed.year} ·{' '}
                      {ed.isDemo ? (
                        <span className="px-1.5 py-0.5 bg-[#FCB632] text-[#14101F] font-semibold">
                          DEMONSTRATION SAMPLE
                        </span>
                      ) : ed.verified ? (
                        'VERIFIED RECORD'
                      ) : (
                        'UNVERIFIED DRAFT'
                      )}{' '}
                      · Status: {ed.status.toUpperCase()}
                    </p>
                    <h3 className="text-base font-bold text-[#14101F]">
                      {ed.editionName} — Champion: {ed.championHouse}
                      {ed.runnerUpHouse ? ` · Runner-up: ${ed.runnerUpHouse}` : ''}
                    </h3>
                    <p className="text-xs text-[#4A4458] leading-relaxed">
                      {ed.highlights}
                    </p>
                  </div>

                  {isAdmin && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void runAction(
                            async () => {
                              await apiClient.updateArchiveEditionStatus(
                                token,
                                ed.id,
                                ed.status === 'published' ? 'draft' : 'published',
                              );
                            },
                            ed.status === 'published'
                              ? `Moved ${ed.editionName} back to draft.`
                              : `Published ${ed.editionName} to the Historical Archive.`,
                          )
                        }
                        className={`px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                          ed.status === 'published'
                            ? 'bg-[#F4F0FA] text-[#14101F] hover:bg-[#E4DEF0]'
                            : 'bg-[#553C9A] text-[#FFFFFF] hover:bg-[#814EAD]'
                        }`}
                      >
                        {ed.status === 'published' ? 'Unpublish' : 'Publish'}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void runAction(
                            async () => {
                              await apiClient.deleteArchiveEdition(token, ed.id);
                            },
                            `Removed archive record ${ed.editionName}.`,
                          )
                        }
                        className="px-2.5 py-1 text-xs font-semibold bg-red-50 text-red-900 hover:bg-red-100 cursor-pointer transition-colors"
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
