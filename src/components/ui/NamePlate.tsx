'use client';

import { useEffect, useRef, useState } from 'react';

import { LAB } from '@/config/animation';
import { cleanName, linkFor, typeName } from '@/lib/nameplate';
import { useScene } from '@/store/scene';

/**
 * THE NAMEPLATE — the Lab's one control.
 *
 * Type, and the field behind it goes and stands in what you typed. It is the
 * shortest honest answer to "can you build something for us": the visitor's own
 * name, made out of the site, a moment after they asked. The link sends the same
 * page, already set, to somebody else.
 */
export function NamePlate() {
  const labText = useScene((s) => s.labText);
  const labCount = useScene((s) => s.labCount);
  const setLabText = useScene((s) => s.setLabText);

  const [value, setValue] = useState('');
  const [copied, setCopied] = useState<'no' | 'yes' | 'failed'>('no');
  /**
   * An input method (Gujarati, Hindi, Japanese…) builds a letter over several
   * keystrokes, and rewriting the field half way through destroys it. Nothing
   * is cleaned until the letter is finished.
   */
  const composing = useRef(false);

  // Arriving on /?for=Acme: the box shows the name the field is already in.
  useEffect(() => {
    if (labText !== LAB.text) setValue((v) => (cleanName(v) === labText ? v : labText));
  }, [labText]);

  const take = (raw: string) => {
    setCopied('no');
    if (composing.current) {
      setValue(raw);
      return;
    }
    const next = typeName(raw);
    setValue(next);
    setLabText(cleanName(next));
  };

  const name = cleanName(value);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(linkFor(name));
      setCopied('yes');
    } catch {
      setCopied('failed');
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <label htmlFor="lab-name" className="t-label text-[var(--color-fg)]">
        TYPE A NAME · YOURS, OR YOUR COMPANY&apos;S
      </label>

      <input
        id="lab-name"
        type="text"
        value={value}
        placeholder="ACME"
        autoComplete="organization"
        autoCapitalize="characters"
        spellCheck={false}
        enterKeyHint="done"
        onChange={(e) => take(e.target.value)}
        onCompositionStart={() => {
          composing.current = true;
        }}
        onCompositionEnd={(e) => {
          composing.current = false;
          take(e.currentTarget.value);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !composing.current) e.currentTarget.blur();
        }}
        className="nameplate"
      />

      <div className="flex min-h-[1.5rem] flex-wrap items-center gap-x-8 gap-y-3">
        {name ? (
          <>
            <button type="button" onClick={copy} className="t-label nameplate-do">
              <span aria-live="polite">
                {copied === 'yes'
                  ? 'LINK COPIED · SEND IT TO THEM'
                  : copied === 'failed'
                    ? 'YOUR BROWSER BLOCKED THE COPY'
                    : `COPY A LINK MADE FOR ${name}`}
              </span>
            </button>
            <button type="button" onClick={() => take('')} className="t-label nameplate-do">
              CLEAR
            </button>
          </>
        ) : (
          <span className="t-label">
            {labCount > 0 ? `${labCount.toLocaleString('en-IN')} POINTS WILL SPELL IT` : ''}
          </span>
        )}
      </div>

      <p className="t-body max-w-[40ch]">
        Every point is on a spring and knows its place in the word. Nothing here is a video, and
        what you type stays in this tab.
      </p>
    </div>
  );
}
