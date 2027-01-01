# Super Lista

Lista de la compra para el móvil con productos, fotos y precios de los supermercados españoles.

- Escribe o dicta frases como «apunta 2 kilos de naranjas, leche y oreos», «quita el atún» o «ya tengo la leche».
- Cada producto se busca en el catálogo del supermercado elegido y aparece con su foto y, si se conoce, su precio.
- Varias listas, productos frecuentes, modo tienda (letra grande y pantalla siempre encendida) e historial de compras.
- Escáner de código de barras para apuntar un producto con la cámara.
- Comunidad (cuando Supabase está configurado): cuentas con correo y contraseña, recetas de la gente, estrellas, comentarios con foto, una charla para todos, denuncias y moderación.
- Funciona sin conexión y se puede instalar en la pantalla de inicio («Añadir a pantalla de inicio»).

## De dónde salen los productos

Cada noche el workflow `Actualizar catálogos` descarga:

| Supermercado | Fuente | Precios |
| --- | --- | --- |
| Mercadona | Tienda online de Mercadona | Sí |
| Consum | Tienda online de Consum | Sí |
| Dia, Alcampo, Ahorramas | Buscador de su tienda online | Sí |
| El Corte Inglés, Gadis | Secciones de su tienda online | Sí |
| Aldi | Ofertas del folleto + Open Food Facts | Solo las ofertas |
| Carrefour, Lidl, Eroski | Open Food Facts (base de datos abierta) | No |

Los súpers que hay que recorrer búsqueda a búsqueda (Alcampo, Ahorramas, Gadis, El Corte Inglés) tienen un tiempo
máximo cada noche: empiezan cada día por otra parte y conservan lo de noches anteriores.

Los catálogos se guardan en `data/stores/` y la web se publica en GitHub Pages con el workflow `Publicar web`.

## Fotos y dibujos

- `js/tamano.js` pide la foto de cada súper al tamaño justo. `node tools/comprobar-fotos.mjs` mira que cargan y cuánto pesan (lo hace el workflow `Capturas`).
- `js/tipo.js` tiene una foto de muestra de cada producto básico, para los súpers que no lo tienen en su catálogo. Lo escribe `tools/muestra.mjs`, que se ejecuta también al publicar.
- `img/ing/` son ingredientes, aparatos, pasillos, momentos del día y mesas (Wikimedia Commons y Flickr; autores en `data/ingredientes-fotos.json`), `img/emo/` los dibujos 3D (`tools/iconos.py`) e `img/recetas/mini/` las copias pequeñas (`tools/minis.py`).
- Para buscar fotos mejores: workflow `Fotos de recetas` con modo `libres` (`tools/fotos-libres.mjs`, busca en los títulos de Open Images) y se eligen a ojo. `tools/realce.py` les da luz y color una sola vez; `tools/inicio.py` recorta las de las tarjetas de Inicio.
- Al publicar, `tools/empaquetar.mjs` junta y encoge el código, y `tools/version.mjs` cambia la versión y, si alguna foto es distinta, hace que los móviles la bajen otra vez.

## Probar en local

```sh
node scripts/build-catalog.mjs mercadona   # descarga un catálogo
python3 -m http.server 8000                # abre http://localhost:8000
```

## Listas compartidas y comunidad (Supabase)

1. Crea un proyecto gratis en Supabase y ejecuta en **SQL Editor** `supabase/listas.sql` y luego `supabase/comunidad.sql`.
2. En **Authentication → Sign In / Providers → Email**, desactiva «Confirm email» (el correo gratuito de Supabase solo llega a los miembros del proyecto).
3. En **Authentication → URL Configuration**, pon como *Site URL* la dirección de la web publicada.
4. Copia la *Project URL* y la *Publishable key* en `js/config.js`.
5. Crea tu cuenta en la app y hazte moderador con la última línea de `supabase/comunidad.sql`.

Para probar sin Supabase: `tools/probar-comunidad/`.
