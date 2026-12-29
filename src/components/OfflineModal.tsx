'use client';

import {
  CloudDownload,
  CloudOff,
  RefreshCw,
  Trash2,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  clearOfflineBundle,
  fetchCacheManifest,
  saveOfflineBundle,
  type OfflineMeta,
  type OfflineState,
} from '@/lib/offline';

export interface OfflineModalProps {
  open: boolean;
  onClose: () => void;
  offlineState: OfflineState;
  savedMeta: OfflineMeta | null;
  remoteVersion: string | null;
  isOnline: boolean;
  onRemoteVersionChange: (version: string | null) => void;
}

const STATE_BADGE_MAP: Record<
  OfflineState,
  { label: string; variant: 'outline' | 'casual' | 'essential' | 'secondary' }
> = {
  unsupported: { label: '브라우저 미지원', variant: 'secondary' },
  'not-saved': { label: '미저장', variant: 'outline' },
  saved: { label: '저장됨', variant: 'casual' },
  'update-available': { label: '업데이트 있음', variant: 'essential' },
};

function formatSavedTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('ko-KR', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function OfflineModal({
  open,
  onClose,
  offlineState,
  savedMeta,
  remoteVersion,
  isOnline,
  onRemoteVersionChange,
}: OfflineModalProps) {
  const [busyAction, setBusyAction] = useState<'save' | 'check' | 'clear' | null>(null);
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (!open) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose();
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  const badgeInfo = STATE_BADGE_MAP[offlineState];

  async function handleSave() {
    setBusyAction('save');
    setMessage(null);
    try {
      const meta = await saveOfflineBundle();
      onRemoteVersionChange(meta.version);
      setMessage({
        kind: 'ok',
        text: `오프라인 저장이 완료되었습니다. (${meta.phraseCount}개 표현, 파일 ${meta.assetCount}개)`,
      });
    } catch (err) {
      setMessage({
        kind: 'error',
        text: err instanceof Error ? err.message : '오프라인 저장 중 오류가 발생했습니다.',
      });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleCheckUpdate() {
    setBusyAction('check');
    setMessage(null);
    try {
      const manifest = await fetchCacheManifest();
      onRemoteVersionChange(manifest.version);
      if (savedMeta && manifest.version !== savedMeta.version) {
        setMessage({
          kind: 'ok',
          text: `새 버전(v${manifest.version})이 있습니다. 업데이트 버튼을 눌러 반영해 주세요.`,
        });
      } else {
        setMessage({ kind: 'ok', text: '최신 상태입니다.' });
      }
    } catch (err) {
      setMessage({
        kind: 'error',
        text: err instanceof Error ? err.message : '업데이트 확인에 실패했습니다.',
      });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleClear() {
    setBusyAction('clear');
    setMessage(null);
    try {
      await clearOfflineBundle();
      setMessage({ kind: 'ok', text: '기기에 저장된 오프라인 데이터를 삭제했습니다.' });
    } catch (err) {
      setMessage({
        kind: 'error',
        text: err instanceof Error ? err.message : '오프라인 데이터 삭제 중 오류가 발생했습니다.',
      });
    } finally {
      setBusyAction(null);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="오프라인 저장 관리"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="max-h-[85dvh] w-full max-w-md space-y-5 overflow-y-auto rounded-xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900 sm:max-h-[90vh] sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-neutral-950 dark:text-neutral-50">
              오프라인 저장
            </h2>
            <p className="text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">
              기본 상태에서는 기기에 데이터를 저장하지 않습니다. 비행기나 로밍 없는 환경에서
              쓰려면 아래 버튼으로 앱과 표현 데이터를 기기에 저장해 두세요.
            </p>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="닫기">
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        <div className="space-y-2.5 rounded-lg border border-neutral-200 bg-neutral-50 p-4 text-xs dark:border-neutral-800 dark:bg-neutral-950">
          <div className="flex items-center justify-between">
            <span className="text-neutral-600 dark:text-neutral-400">네트워크 상태</span>
            <span className="inline-flex items-center gap-1 font-medium text-neutral-950 dark:text-neutral-50">
              {isOnline ? (
                <>
                  <Wifi
                    className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400"
                    aria-hidden="true"
                  />
                  온라인
                </>
              ) : (
                <>
                  <WifiOff
                    className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400"
                    aria-hidden="true"
                  />
                  오프라인
                </>
              )}
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-neutral-600 dark:text-neutral-400">저장 상태</span>
            <Badge variant={badgeInfo.variant}>{badgeInfo.label}</Badge>
          </div>

          {savedMeta && (
            <>
              <div className="flex items-center justify-between border-t border-neutral-200 pt-2 dark:border-neutral-800">
                <span className="text-neutral-600 dark:text-neutral-400">저장된 버전</span>
                <span className="font-mono text-neutral-800 dark:text-neutral-200">
                  v{savedMeta.version}
                </span>
              </div>
              {remoteVersion && remoteVersion !== savedMeta.version && (
                <div className="flex items-center justify-between">
                  <span className="text-amber-700 dark:text-amber-400">최신 버전</span>
                  <span className="font-mono font-medium text-amber-800 dark:text-amber-300">
                    v{remoteVersion}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="text-neutral-600 dark:text-neutral-400">포함 데이터</span>
                <span className="text-neutral-800 dark:text-neutral-200">
                  {savedMeta.phraseCount}개 표현, 파일 {savedMeta.assetCount}개
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-neutral-600 dark:text-neutral-400">저장 시각</span>
                <span className="text-neutral-800 dark:text-neutral-200">
                  {formatSavedTime(savedMeta.savedAt)}
                </span>
              </div>
            </>
          )}
        </div>

        {message && (
          <p
            className={
              message.kind === 'error'
                ? 'rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300'
                : 'rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300'
            }
          >
            {message.text}
          </p>
        )}

        <div className="flex flex-col gap-2">
          {offlineState === 'unsupported' && (
            <p className="inline-flex items-center gap-2 rounded-lg bg-neutral-100 px-3 py-2 text-xs text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300">
              <CloudOff className="h-4 w-4 shrink-0" aria-hidden="true" />
              현재 브라우저는 오프라인 저장 기능을 지원하지 않습니다.
            </p>
          )}

          {offlineState === 'not-saved' && (
            <Button
              onClick={handleSave}
              disabled={busyAction !== null || !isOnline}
              className="w-full"
            >
              <CloudDownload className="h-4 w-4" aria-hidden="true" />
              {busyAction === 'save' ? '저장 중...' : '오프라인 저장하기'}
            </Button>
          )}

          {offlineState === 'update-available' && (
            <>
              <Button
                onClick={handleSave}
                disabled={busyAction !== null || !isOnline}
                className="w-full"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                {busyAction === 'save' ? '업데이트 중...' : '최신 버전으로 업데이트'}
              </Button>
              <Button
                variant="outline"
                onClick={handleClear}
                disabled={busyAction !== null}
                className="w-full text-red-700 hover:bg-red-50 hover:text-red-800 dark:text-red-400 dark:hover:bg-red-950/40 dark:hover:text-red-300"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                {busyAction === 'clear' ? '삭제 중...' : '오프라인 데이터 삭제'}
              </Button>
            </>
          )}

          {offlineState === 'saved' && (
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="outline"
                onClick={handleCheckUpdate}
                disabled={busyAction !== null || !isOnline}
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                {busyAction === 'check' ? '확인 중...' : '업데이트 확인'}
              </Button>
              <Button
                variant="outline"
                onClick={handleClear}
                disabled={busyAction !== null}
                className="text-red-700 hover:bg-red-50 hover:text-red-800 dark:text-red-400 dark:hover:bg-red-950/40 dark:hover:text-red-300"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                {busyAction === 'clear' ? '삭제 중...' : '데이터 삭제'}
              </Button>
            </div>
          )}
        </div>

        <p className="border-t border-neutral-100 pt-3 text-xs leading-relaxed text-neutral-500 dark:border-neutral-800 dark:text-neutral-400">
          팁: Safari 또는 Chrome 메뉴에서 &apos;홈 화면에 추가&apos;를 누르면 앱처럼 바로 열 수 있습니다.
        </p>
      </div>
    </div>
  );
}
