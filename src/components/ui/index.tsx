import { useEffect, useId, useRef, useState, type ReactNode, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { icon, img } from '../../assets';
import { useBodyLock, useInView } from '../../hooks';
import './ui.css';

/* ---------------- Logo ---------------- */
export function Logo({ variant = 'full', className = '', style }: { variant?: 'full' | 'mark'; className?: string; style?: CSSProperties }) {
  return (
    <span className={`logo logo--${variant} ${className}`} style={style} role="img" aria-label="OSAKA SPA">
      <img src={img.logo} alt="" draggable={false} />
    </span>
  );
}

/* ---------------- Lotus ornament divider ---------------- */
export function Ornament({ size = 'md', className = '' }: { size?: 'md' | 'lg'; className?: string }) {
  const line = size === 'lg' ? icon.lineGoldLong : icon.lineGold;
  const lineAlt = size === 'lg' ? icon.lineGoldLongAlt : icon.lineGoldAlt;
  return (
    <div className={`ornament ornament--${size} ${className}`} aria-hidden="true">
      <img className="ornament__line ornament__line--left" src={lineAlt} alt="" />
      <Logo variant="mark" className="ornament__mark" />
      <img className="ornament__line" src={line} alt="" />
    </div>
  );
}

/* ---------------- Buttons ---------------- */
type BtnProps = {
  children: ReactNode;
  to?: string;
  href?: string;
  onClick?: () => void;
  variant?: 'gold' | 'outline';
  size?: 'md' | 'lg';
  arrow?: boolean;
  className?: string;
  type?: 'button' | 'submit';
  disabled?: boolean;
  style?: CSSProperties;
  ariaLabel?: string;
};

export function Button({
  children,
  to,
  href,
  onClick,
  variant = 'gold',
  size = 'md',
  arrow = true,
  className = '',
  type = 'button',
  disabled,
  style,
  ariaLabel,
}: BtnProps) {
  const cls = `btn btn--${variant} ${size === 'lg' ? 'btn--lg' : ''} ${className}`;
  const content = (
    <>
      {children}
      {arrow && <img src={icon.arrowRight} alt="" aria-hidden="true" />}
    </>
  );
  if (to)
    return (
      <Link to={to} className={cls} style={style} onClick={onClick} aria-label={ariaLabel}>
        {content}
      </Link>
    );
  if (href)
    return (
      <a href={href} className={cls} style={style} target="_blank" rel="noreferrer" aria-label={ariaLabel}>
        {content}
      </a>
    );
  return (
    <button type={type} className={cls} onClick={onClick} disabled={disabled} style={style} aria-label={ariaLabel}>
      {content}
    </button>
  );
}

/* ---------------- Section heading ---------------- */
export function SectionTitle({
  children,
  as: Tag = 'h2',
  center,
  className = '',
}: {
  children: ReactNode;
  as?: 'h1' | 'h2' | 'h3';
  center?: boolean;
  className?: string;
}) {
  return <Tag className={`display gold-text section-title ${center ? 'section-title--center' : ''} ${className}`}>{children}</Tag>;
}

/* ---------------- Reveal on scroll ---------------- */
export function Reveal({
  children,
  className = '',
  delay = 0,
  as: Tag = 'div',
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  as?: 'div' | 'section' | 'li' | 'article';
}) {
  const { ref, inView } = useInView<HTMLDivElement>();
  return (
    <Tag
      ref={ref as never}
      className={`reveal ${inView ? 'is-visible' : ''} ${className}`}
      style={delay ? { transitionDelay: `${delay}ms` } : undefined}
    >
      {children}
    </Tag>
  );
}

/* ---------------- Stars ---------------- */
export function Stars({ value = 5, max = 5 }: { value?: number; max?: number }) {
  return (
    <span className="stars" role="img" aria-label={`${value}/${max} sao`}>
      {Array.from({ length: max }, (_, i) => (
        <img key={i} src={icon.star} alt="" className={i < value ? '' : 'stars__off'} />
      ))}
    </span>
  );
}

/* ---------------- Carousel arrows ---------------- */
export function Arrow({
  dir,
  onClick,
  size = 'sm',
  className = '',
  disabled,
  label,
}: {
  dir: 'prev' | 'next';
  onClick: () => void;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  disabled?: boolean;
  label?: string;
}) {
  const src = size === 'lg' ? icon.chevronLarge : size === 'md' ? icon.chevronMedium : icon.chevronSmall;
  return (
    <button
      type="button"
      className={`arrow arrow--${dir} arrow--${size} ${className}`}
      onClick={onClick}
      disabled={disabled}
      aria-label={label ?? (dir === 'prev' ? 'Trước' : 'Tiếp theo')}
    >
      <img src={src} alt="" />
    </button>
  );
}

export function Dots({
  count,
  active,
  onSelect,
  variant = 'dark',
  className = '',
}: {
  count: number;
  active: number;
  onSelect: (i: number) => void;
  variant?: 'dark' | 'light';
  className?: string;
}) {
  return (
    <div className={`dots dots--${variant} ${className}`} role="tablist">
      {Array.from({ length: count }, (_, i) => (
        <button
          key={i}
          type="button"
          role="tab"
          aria-selected={i === active}
          aria-label={`Slide ${i + 1}`}
          className={`dots__dot ${i === active ? 'is-active' : ''}`}
          onClick={() => onSelect(i)}
        />
      ))}
    </div>
  );
}

/* ---------------- Accordion ---------------- */
export function Accordion({ items, defaultOpen = -1 }: { items: { q: string; a: string }[]; defaultOpen?: number }) {
  const [open, setOpen] = useState(defaultOpen);
  const base = useId();
  return (
    <div className="accordion">
      {items.map((it, i) => {
        const isOpen = open === i;
        return (
          <div key={it.q} className={`accordion__item ${isOpen ? 'is-open' : ''}`}>
            <h3>
              <button
                type="button"
                className="accordion__btn"
                aria-expanded={isOpen}
                aria-controls={`${base}-${i}`}
                id={`${base}-h-${i}`}
                onClick={() => setOpen(isOpen ? -1 : i)}
              >
                <span>{it.q}</span>
                <span className="accordion__icon" aria-hidden="true" />
              </button>
            </h3>
            <div id={`${base}-${i}`} role="region" aria-labelledby={`${base}-h-${i}`} className="accordion__panel">
              <div className="accordion__inner">
                <p>{it.a}</p>
              </div>
            </div>
            <img className="accordion__line" src={icon.lineFaq} alt="" aria-hidden="true" />
          </div>
        );
      })}
    </div>
  );
}

/* ---------------- Modal ---------------- */
export function Modal({
  open,
  onClose,
  children,
  label,
  size = 'md',
  className = '',
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  label: string;
  size?: 'sm' | 'md' | 'lg' | 'full';
  className?: string;
}) {
  useBodyLock(open);
  const dialogRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const prevFocus = document.activeElement as HTMLElement | null;
    const node = dialogRef.current;
    const focusables = () =>
      Array.from(
        node?.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input,select,textarea,[tabindex]:not([tabindex="-1"])') ?? [],
      );
    const timer = window.setTimeout(() => {
      if (node && !node.contains(document.activeElement)) {
        (focusables()[0] ?? node)?.focus();
      }
    }, 30);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
      if (e.key === 'Tab') {
        const f = focusables();
        if (!f.length) return;
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('keydown', onKey);
      prevFocus?.focus?.();
    };
  }, [open]);

  if (!open) return null;
  return createPortal(
    <div className="modal" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={dialogRef} className={`modal__dialog modal__dialog--${size} ${className}`} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1}>
        <button type="button" className="modal__close" onClick={onClose} aria-label="Đóng">
          <span aria-hidden="true">×</span>
        </button>
        {children}
      </div>
    </div>,
    document.body,
  );
}

/* ---------------- Lightbox ---------------- */
export function Lightbox({
  images,
  index,
  onClose,
  onIndex,
}: {
  images: { src: string; alt: string }[];
  index: number | null;
  onClose: () => void;
  onIndex: (i: number) => void;
}) {
  const open = index !== null;
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') onIndex(((index ?? 0) + 1) % images.length);
      if (e.key === 'ArrowLeft') onIndex(((index ?? 0) - 1 + images.length) % images.length);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, index, images.length, onIndex]);
  if (index === null) return null;
  const cur = images[index];
  return (
    <Modal open={open} onClose={onClose} label="Xem ảnh" size="full" className="lightbox">
      <figure className="lightbox__figure">
        <img src={cur.src} alt={cur.alt} />
        <figcaption>
          {cur.alt} <span>({index + 1}/{images.length})</span>
        </figcaption>
      </figure>
      <Arrow dir="prev" size="lg" className="lightbox__prev" onClick={() => onIndex((index - 1 + images.length) % images.length)} />
      <Arrow dir="next" size="lg" className="lightbox__next" onClick={() => onIndex((index + 1) % images.length)} />
    </Modal>
  );
}

/* ---------------- Misc ---------------- */
export function Highlighted({ parts }: { parts: { text: string; match: boolean }[] }) {
  return (
    <>
      {parts.map((p, i) => (p.match ? <mark key={i}>{p.text}</mark> : <span key={i}>{p.text}</span>))}
    </>
  );
}

export function Breadcrumbs({ items }: { items: { label: string; to?: string }[] }) {
  return (
    <nav className="breadcrumbs" aria-label="Breadcrumb">
      <ol>
        <li>
          <Link to="/">Trang chủ</Link>
        </li>
        {items.map((it) => (
          <li key={it.label}>{it.to ? <Link to={it.to}>{it.label}</Link> : <span aria-current="page">{it.label}</span>}</li>
        ))}
      </ol>
    </nav>
  );
}
