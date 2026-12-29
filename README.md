# VEKTOR — Landing page

Landing monocromática para la agencia de implementación y gestión de inteligencia artificial y software a medida. Incluye animación tridimensional de partículas vinculada al scroll, responsive y compatible con movimiento reducido.

## Desarrollo local

No requiere instalar dependencias ni compilar. Puedes abrir `index.html` o servir los archivos desde la raíz:

```bash
python -m http.server 8000
```

Visita `http://localhost:8000`. Los archivos `index.html`, `style.css` y `main.js` son el código fuente de la versión aprobada.

## Despliegue

Publica los tres archivos estáticos desde la raíz en cualquier servicio de hosting estático. No hay backend ni claves privadas. La llamada a la acción abre Instagram de VEKTOR; el logotipo tipográfico es provisional. La página actual de revisión es privada y esta copia no publica GitHub Pages automáticamente.

## Rendimiento

Renderizado WebGL cuando hay aceleración gráfica disponible; alternativa Canvas 2D por lotes si no se admite. Se mantienen la misma geometría y densidad de partículas, con pausa fuera de pantalla y cálculo de scroll sin consultar el layout cada fotograma.
