import Link from 'next/link';
import OptimizedImage from '../ui/OptimizedImage';

export default function NotFoundContent() {
  return (
    <main className="not-found-page">
      <div className="not-found-grid">
        <section className="not-found-copy" aria-labelledby="not-found-title">
          <div className="not-found-overline">
            <span>Wemray Technology</span>
            <span>Route 404</span>
          </div>

          <p className="not-found-index">Page not found <span aria-hidden="true">/</span> 404</p>
          <div className="not-found-number" aria-hidden="true"><span>4</span><span>0</span><span>4</span></div>
          <h1 id="not-found-title">This page<br /><em>isn’t here.</em></h1>
          <p className="not-found-description">
            The address may have changed, or the page may have moved. Let’s get you back to
            something useful.
          </p>
          <div className="not-found-actions">
            <Link className="not-found-primary" href="/">Back to home <span aria-hidden="true">↗</span></Link>
            <Link className="not-found-secondary" href="/raynovation">Explore Raynovation</Link>
          </div>
        </section>

        <aside className="not-found-map" aria-label="Wemray route map">
          <div className="not-found-map-head"><span>W / ROUTE MAP</span><span>PH / NG</span></div>
          <div className="not-found-map-art" aria-hidden="true">
            <OptimizedImage className="not-found-map-photo" src="/images/about-hero.jpg" />
            <span className="not-found-map-line not-found-map-line-a" />
            <span className="not-found-map-line not-found-map-line-b" />
            <span className="not-found-map-line not-found-map-line-c" />
            <span className="not-found-map-node not-found-map-node-home">HOME</span>
            <span className="not-found-map-node not-found-map-node-lost">404</span>
            <span className="not-found-map-node not-found-map-node-academy">ACADEMY</span>
            <span className="not-found-map-cross">×</span>
            <span className="not-found-map-coordinate">PORT HARCOURT<br />NIGERIA</span>
          </div>
          <div className="not-found-map-foot">
            <span>DESTINATION NOT FOUND</span>
            <span>RETURN TO A KNOWN ROUTE <i aria-hidden="true">→</i></span>
          </div>
        </aside>
      </div>

      <div className="not-found-footer">
        <span>Wemray Technology</span>
        <span>Digital work, built with purpose.</span>
      </div>
    </main>
  );
}
