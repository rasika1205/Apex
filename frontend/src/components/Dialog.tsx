import React, { useRef } from 'react';
import * as Radix from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { Model } from '../three/Model';
import type { ModelName, ModelState } from '../three/models';

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  note?: string;
  model: ModelName;
  accent: string;
  state?: ModelState;
  children: React.ReactNode;
}

export const Dialog = ({ open, onClose, title, note, model, accent, state, children }: DialogProps) => {
  const opener = useRef<Element | null>(null);

  // A form starts in its first field, or at the tile that is chosen; without one, the first button gets the focus.
  const takeFocus = (event: Event) => {
    opener.current = document.activeElement;
    const field = (event.currentTarget as HTMLElement).querySelector<HTMLElement>('input:not([type="radio"]), input:checked, textarea');
    if (!field) return;
    event.preventDefault();
    field.focus();
  };
  // The dialogs open without a trigger of their own, so this takes the focus back to where it was. Safari gives none to a clicked button.
  const giveBackFocus = (event: Event) => {
    event.preventDefault();
    const target = opener.current?.isConnected && opener.current !== document.body ? opener.current : document.getElementById('content');
    (target as HTMLElement | null)?.focus({ preventScroll: true });
  };

  return (
    <Radix.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Radix.Portal>
        <Radix.Overlay className="dialog__shade" />
        <Radix.Content
          className="panel dialog"
          onOpenAutoFocus={takeFocus}
          onCloseAutoFocus={giveBackFocus}
          {...(!note && { 'aria-describedby': undefined })}
        >
          <header className="dialog__head">
            <Model name={model} accent={accent} state={state} size={76} alive />
            <div>
              <Radix.Title>{title}</Radix.Title>
              {note && <Radix.Description>{note}</Radix.Description>}
            </div>
            <Radix.Close className="dialog__close" aria-label="Close"><X /></Radix.Close>
          </header>
          <div className="dialog__body">{children}</div>
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  );
};
