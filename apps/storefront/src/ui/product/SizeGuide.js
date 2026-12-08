export class SizeGuide {
  constructor() {
    this.isExpanded = false;
  }

  render(product, onToggleRedraw) {
    const container = document.createElement('div');
    container.className = 'pe-size-guide';

    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className = 'pe-size-guide-toggle';
    toggleBtn.setAttribute('aria-expanded', this.isExpanded ? 'true' : 'false');
    const panelId = `pe-size-guide-panel-${product.id}`;
    toggleBtn.setAttribute('aria-controls', panelId);
    toggleBtn.textContent = this.isExpanded
      ? 'Ocultar guia de medidas'
      : 'Guia de medidas (cm)';

    toggleBtn.addEventListener('click', () => {
      this.isExpanded = !this.isExpanded;
      if (typeof onToggleRedraw === 'function') {
        onToggleRedraw();
      }
    });

    container.appendChild(toggleBtn);

    const panel = document.createElement('div');
    panel.id = panelId;
    panel.className = 'pe-size-guide-panel';
    panel.hidden = !this.isExpanded;

    if (this.isExpanded) {
      if (product.measurementGuidance) {
        const guidance = document.createElement('p');
        guidance.className = 'pe-guidance-note';
        guidance.textContent = product.measurementGuidance;
        panel.appendChild(guidance);
      }

      if (product.sizeGuideTable && Array.isArray(product.sizeGuideTable.columns)) {
        const table = document.createElement('table');
        table.className = 'pe-size-table';
        const headRow = document.createElement('tr');
        for (const col of product.sizeGuideTable.columns) {
          const th = document.createElement('th');
          th.scope = 'col';
          th.textContent = col.label;
          headRow.appendChild(th);
        }
        const thead = document.createElement('thead');
        thead.appendChild(headRow);
        table.appendChild(thead);
        const tbody = document.createElement('tbody');
        for (const row of product.sizeGuideTable.rows) {
          const tr = document.createElement('tr');
          for (const col of product.sizeGuideTable.columns) {
            const td = document.createElement('td');
            td.textContent = row[col.key] ?? '';
            tr.appendChild(td);
          }
          tbody.appendChild(tr);
        }
        table.appendChild(tbody);
        panel.appendChild(table);
      } else if (Array.isArray(product.sizeGuide) && product.sizeGuide.length > 0) {
        const table = document.createElement('table');
        table.className = 'pe-size-table';

        const thead = document.createElement('thead');
        const headRow = document.createElement('tr');
        for (const col of ['Tam.', 'Tórax / Busto', 'Comprimento', 'Manga / Cintura']) {
          const th = document.createElement('th');
          th.scope = 'col';
          th.textContent = col;
          headRow.appendChild(th);
        }
        thead.appendChild(headRow);
        table.appendChild(thead);

        const tbody = document.createElement('tbody');
        for (const row of product.sizeGuide) {
          const tr = document.createElement('tr');
          for (const val of [row.size, row.chestCm, row.lengthCm, row.sleeveCm]) {
            const td = document.createElement('td');
            td.textContent = val;
            tr.appendChild(td);
          }
          tbody.appendChild(tr);
        }
        table.appendChild(tbody);
        panel.appendChild(table);
      }
    }

    container.appendChild(panel);
    return container;
  }
}
