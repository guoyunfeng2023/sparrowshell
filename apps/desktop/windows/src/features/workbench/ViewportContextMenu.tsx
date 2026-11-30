import { useLayoutEffect, useState } from 'react';
import type { HTMLAttributes, RefObject } from 'react';
import { createPortal } from 'react-dom';
import { contextMenuPosition } from './remoteFileUtils';

type ViewportContextMenuProps = HTMLAttributes<HTMLDivElement> & {
  x: number;
  y: number;
  menuRef: RefObject<HTMLDivElement | null>;
};

export function ViewportContextMenu({ x, y, menuRef, className = '', children, ...props }: ViewportContextMenuProps) {
  const [position, setPosition] = useState({ x, y });
  const [visible, setVisible] = useState(false);

  useLayoutEffect(() => {
    const menu = menuRef.current;
    if (!menu) return;
    setVisible(false);

    const reposition = () => {
      const next = contextMenuPosition(
        x,
        y,
        menu.offsetWidth,
        menu.offsetHeight,
        window.innerWidth,
        window.innerHeight,
      );
      setPosition(next);
      setVisible(true);
    };

    reposition();
    const observer = new ResizeObserver(reposition);
    observer.observe(menu);
    return () => observer.disconnect();
  }, [x, y, menuRef]);

  return createPortal(
    <div
      {...props}
      ref={menuRef}
      className={`${className} viewport-context-menu`.trim()}
      style={{ left: position.x, top: position.y, visibility: visible ? 'visible' : 'hidden' }}
    >
      {children}
    </div>,
    document.body,
  );
}
