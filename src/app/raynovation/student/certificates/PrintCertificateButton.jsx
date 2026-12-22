'use client';

export default function PrintCertificateButton() {
  return <button className="rl-join-button" type="button" onClick={() => window.print()}>Print or save as PDF</button>;
}
