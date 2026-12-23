'use client';

export default function PrintCertificateButton() {
  function print(event) {
    const panel = event.currentTarget.closest('.rl-print-certificate');
    panel.dataset.print = 'selected';
    window.addEventListener('afterprint', () => { delete panel.dataset.print; }, { once: true });
    window.print();
  }
  return <button className="rl-join-button" type="button" onClick={print}>Print or save as PDF</button>;
}
