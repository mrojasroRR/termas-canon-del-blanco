// Configuración del sitio. Único archivo que se edita por cliente. Lo vacío se oculta.
window.CDB_CONFIG = {
  whatsapp: '',          // internacional sin "+", p. ej. 56912345678 (POR CONFIRMAR con el cliente)
  instagram: 'canondelblanco',
  direccion: '',         // texto de dirección (POR CONFIRMAR)
  apiUrl: '',            // URL del motor (contrato en docs/02-design-system.md §Contrato). Vacío = solo solicitud
  unidades: {
    LODGE3: { nombre: 'Habitación del lodge', max: 3, noches: true },
    CAB2: { nombre: 'Cabaña para dos', max: 2, noches: true },
    CAB4: { nombre: 'Cabaña para cuatro', max: 4, noches: true },
    TERMAS: { nombre: 'Termas · pase de día', max: 20, noches: false },
  },
};
