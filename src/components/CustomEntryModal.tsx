'use client';

import { X } from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import { ChunkDisplay } from '@/components/ChunkDisplay';
import { Button } from '@/components/ui/button';
import {
  buildChunksFromCustomEntry,
  type CustomEntry,
  type CustomEntryInput,
} from '@/lib/customEntries';

export interface CustomEntryModalProps {
  open: boolean;
  editingEntry: CustomEntry | null;
  onClose: () => void;
  onSave: (input: CustomEntryInput, editingId: string | null) => void;
}

export function CustomEntryModal({
  open,
  editingEntry,
  onClose,
  onSave,
}: CustomEntryModalProps) {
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

  return (
    <CustomEntryDialog
      key={`${editingEntry?.id ?? 'new'}:${open ? 'open' : 'closed'}`}
      editingEntry={editingEntry}
      onClose={onClose}
      onSave={onSave}
    />
  );
}

interface CustomEntryDialogProps {
  editingEntry: CustomEntry | null;
  onClose: () => void;
  onSave: (input: CustomEntryInput, editingId: string | null) => void;
}

function CustomEntryDialog({ editingEntry, onClose, onSave }: CustomEntryDialogProps) {
  const [ko, setKo] = useState(editingEntry?.ko ?? '');
  const [jp, setJp] = useState(editingEntry?.jp ?? '');
  const [koPron, setKoPron] = useState(editingEntry?.koPron ?? '');
  const [note, setNote] = useState(editingEntry?.note ?? '');
  const [error, setError] = useState<string | null>(null);

  const previewChunks = jp.trim().length > 0 ? buildChunksFromCustomEntry({ jp, koPron }) : [];

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ko.trim() || !jp.trim()) {
      setError('한국어 뜻과 일본어를 모두 입력해 주세요.');
      return;
    }
    onSave(
      {
        ko: ko.trim(),
        jp: jp.trim(),
        koPron: koPron.trim(),
        note: note.trim(),
      },
      editingEntry?.id ?? null
    );
    onClose();
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={editingEntry ? '단어 수정' : '단어 직접 추가'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-neutral-200 bg-white p-5 text-neutral-950 shadow-lg dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-50 sm:p-6"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">
            {editingEntry ? '내 단어 수정' : '내 단어 직접 추가'}
          </h2>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="닫기">
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="custom-entry-ko"
              className="block text-sm font-medium text-neutral-800 dark:text-neutral-200"
            >
              한국어 뜻 <span className="text-red-600 dark:text-red-400">*</span>
            </label>
            <input
              id="custom-entry-ko"
              type="text"
              value={ko}
              onChange={(event) => {
                setKo(event.target.value);
                if (error) setError(null);
              }}
              placeholder="예: 물 한 잔 더 주세요."
              className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2.5 text-base text-neutral-950 placeholder:text-neutral-400 focus:border-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-200 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500 dark:focus:border-neutral-300 dark:focus:ring-neutral-800"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="custom-entry-jp"
              className="block text-sm font-medium text-neutral-800 dark:text-neutral-200"
            >
              일본어 <span className="text-red-600 dark:text-red-400">*</span>
            </label>
            <input
              id="custom-entry-jp"
              type="text"
              value={jp}
              onChange={(event) => {
                setJp(event.target.value);
                if (error) setError(null);
              }}
              placeholder="예: お水を もう一杯 ください。"
              className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2.5 text-base text-neutral-950 placeholder:text-neutral-400 focus:border-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-200 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500 dark:focus:border-neutral-300 dark:focus:ring-neutral-800"
            />
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              스페이스로 띄어 입력하면 Wakachi 의미 단위 상자로 나뉘어 표시됩니다.
            </p>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="custom-entry-pron"
              className="block text-sm font-medium text-neutral-800 dark:text-neutral-200"
            >
              한국어 발음 <span className="text-xs font-normal text-neutral-500">(선택)</span>
            </label>
            <input
              id="custom-entry-pron"
              type="text"
              value={koPron}
              onChange={(event) => setKoPron(event.target.value)}
              placeholder="예: 오미즈오 모-잇파이 쿠다사이"
              className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2.5 text-base text-neutral-950 placeholder:text-neutral-400 focus:border-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-200 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500 dark:focus:border-neutral-300 dark:focus:ring-neutral-800"
            />
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              장음은 하이픈(-)으로 표기할 수 있으며, 단어 수가 맞으면 각 상자 아래에 짝지어 표시됩니다.
            </p>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="custom-entry-note"
              className="block text-sm font-medium text-neutral-800 dark:text-neutral-200"
            >
              메모 / 상황 <span className="text-xs font-normal text-neutral-500">(선택)</span>
            </label>
            <input
              id="custom-entry-note"
              type="text"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="예: 식당, 출장 회식, 일본어 과외"
              className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2.5 text-base text-neutral-950 placeholder:text-neutral-400 focus:border-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-200 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500 dark:focus:border-neutral-300 dark:focus:ring-neutral-800"
            />
          </div>

          {previewChunks.length > 0 && (
            <div className="space-y-2 rounded-lg border border-neutral-200 bg-neutral-50 p-3 dark:border-neutral-800 dark:bg-neutral-950">
              <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">미리 보기</p>
              <ChunkDisplay
                chunks={previewChunks}
                showSpacing
                showPause={false}
                showFurigana={false}
                showPronunciation={koPron.trim().length > 0}
                showGloss={false}
              />
            </div>
          )}

          {error && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 border-t border-neutral-100 pt-3 dark:border-neutral-800">
            <Button type="button" variant="ghost" onClick={onClose}>
              취소
            </Button>
            <Button type="submit">{editingEntry ? '수정 저장' : '추가하기'}</Button>
          </div>
        </form>
      </div>
    </div>
  );
}
