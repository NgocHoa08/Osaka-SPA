import type { ReactNode } from 'react';
import { Breadcrumbs } from '../components/ui';
import './pages.css';

export function PageHero({
  title,
  lead,
  image,
  imagePos,
  crumbs,
  children,
}: {
  title: string;
  lead?: string;
  image: string;
  imagePos?: string;
  crumbs: { label: string; to?: string }[];
  children?: ReactNode;
}) {
  return (
    <section className="phero">
      <div className="bg-layer">
        <img src={image} alt="" style={{ objectPosition: imagePos }} />
        <span className="phero__shade" />
      </div>
      <div className="container phero__inner">
        <Breadcrumbs items={crumbs} />
        <h1 className="display gold-text phero__title">{title}</h1>
        {lead && <p className="phero__lead">{lead}</p>}
        {children}
      </div>
    </section>
  );
}
