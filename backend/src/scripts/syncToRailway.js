const fs = require('fs');
const path = require('path');

const LOCAL_BASE = process.env.LOCAL_API_BASE || 'http://localhost:4000/api/v1';
const RAILWAY_BASE = process.env.RAILWAY_API_BASE || 'https://opalo-pos-production.up.railway.app/api/v1';
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@opalo.hn';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'Admin123!';

async function login(baseUrl) {
  const res = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD })
  }).then((r) => r.json());

  if (!res?.success || !res?.data?.token) {
    throw new Error(`No se pudo autenticar en ${baseUrl}: ${res?.message || 'Error desconocido'}`);
  }
  return res.data.token;
}

function resolveLocalUploadPath(imagenUrl) {
  if (!imagenUrl) return null;
  const idx = imagenUrl.indexOf('/uploads/');
  if (idx === -1) return null;
  const rel = imagenUrl.slice(idx).replace(/^\/+/, '');
  const full = path.join(__dirname, '../../public', rel);
  return fs.existsSync(full) ? full : null;
}

async function isRailwayImageHealthy(imagenUrl) {
  if (!imagenUrl) return false;
  const host = RAILWAY_BASE.replace(/\/api\/v1\/?$/, '');
  const targetUrl = imagenUrl.startsWith('http')
    ? imagenUrl.replace(/^http:\/\//i, 'https://')
    : `${host}${imagenUrl.startsWith('/') ? '' : '/'}${imagenUrl}`;
  try {
    const res = await fetch(targetUrl, { method: 'HEAD' });
    return res.ok;
  } catch {
    return false;
  }
}

async function uploadImageToRailway(localFilePath, railwayToken) {
  const buffer = fs.readFileSync(localFilePath);
  const filename = path.basename(localFilePath);
  const ext = path.extname(filename).toLowerCase();
  const mime =
    ext === '.png'
      ? 'image/png'
      : ext === '.webp'
        ? 'image/webp'
        : ext === '.gif'
          ? 'image/gif'
          : 'image/jpeg';

  const form = new FormData();
  form.append('imagen', new Blob([buffer], { type: mime }), filename);

  const res = await fetch(`${RAILWAY_BASE}/productos/upload-imagen`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${railwayToken}` },
    body: form
  }).then((r) => r.json());

  if (!res?.success || !res?.data?.url) {
    throw new Error(`Error subiendo ${filename}: ${res?.message || 'Sin URL'}`);
  }
  return res.data.url;
}

async function sync() {
  console.log('🔄 Autenticando en Localhost y Railway...');
  const [localToken, railwayToken] = await Promise.all([
    login(LOCAL_BASE),
    login(RAILWAY_BASE)
  ]);

  console.log('📦 Descargando catálogos...');
  const [localCats, localSups, localProds, railCats, railSups, railProds] = await Promise.all([
    fetch(`${LOCAL_BASE}/categorias?estado=ACTIVO`, { headers: { Authorization: `Bearer ${localToken}` } }).then((r) => r.json()),
    fetch(`${LOCAL_BASE}/proveedores`, { headers: { Authorization: `Bearer ${localToken}` } }).then((r) => r.json()),
    fetch(`${LOCAL_BASE}/productos?estado=ACTIVO&limit=100`, { headers: { Authorization: `Bearer ${localToken}` } }).then((r) => r.json()),
    fetch(`${RAILWAY_BASE}/categorias?estado=ACTIVO`, { headers: { Authorization: `Bearer ${railwayToken}` } }).then((r) => r.json()),
    fetch(`${RAILWAY_BASE}/proveedores`, { headers: { Authorization: `Bearer ${railwayToken}` } }).then((r) => r.json()),
    fetch(`${RAILWAY_BASE}/productos?estado=ACTIVO&limit=100`, { headers: { Authorization: `Bearer ${railwayToken}` } }).then((r) => r.json())
  ]);

  const railCatMap = new Map((railCats.data || []).map((c) => [c.nombre.toLowerCase().trim(), c.id]));
  const railSupMap = new Map((railSups.data || []).map((s) => [s.nombre_empresa.toLowerCase().trim(), s.id]));
  const railProdMap = new Map((railProds.data || []).map((p) => [p.nombre.toLowerCase().trim(), p]));

  // 1. Categorías faltantes
  for (const c of localCats.data || []) {
    const key = c.nombre.toLowerCase().trim();
    if (!railCatMap.has(key)) {
      console.log(`➕ Creando categoría en Railway: ${c.nombre}`);
      const res = await fetch(`${RAILWAY_BASE}/categorias`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${railwayToken}` },
        body: JSON.stringify({ nombre: c.nombre, descripcion: c.descripcion || '' })
      }).then((r) => r.json());
      if (res.data?.id) railCatMap.set(key, res.data.id);
    }
  }

  // 2. Proveedores faltantes
  for (const s of localSups.data || []) {
    const key = s.nombre_empresa.toLowerCase().trim();
    if (!railSupMap.has(key)) {
      console.log(`➕ Creando proveedor en Railway: ${s.nombre_empresa}`);
      const res = await fetch(`${RAILWAY_BASE}/proveedores`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${railwayToken}` },
        body: JSON.stringify({
          nombre_empresa: s.nombre_empresa,
          contacto_nombre: s.contacto_nombre,
          telefono: s.telefono,
          email: s.email,
          direccion: s.direccion
        })
      }).then((r) => r.json());
      if (res.data?.id) railSupMap.set(key, res.data.id);
    }
  }

  // 3. Productos faltantes y restauración de imágenes rotas en Railway desde copias locales
  for (const p of localProds.data || []) {
    const key = p.nombre.toLowerCase().trim();
    const existingRail = railProdMap.get(key);
    const localImgFile = resolveLocalUploadPath(p.imagen_url);

    if (!existingRail) {
      let finalImageUrl = p.imagen_url || null;
      if (localImgFile) {
        console.log(`📸 Subiendo imagen de "${p.nombre}" a Railway...`);
        finalImageUrl = await uploadImageToRailway(localImgFile, railwayToken);
      }

      console.log(`➕ Creando producto en Railway: ${p.nombre}`);
      const catId = railCatMap.get((p.categoria_nombre || '').toLowerCase().trim()) || 1;
      const supId = p.proveedor_nombre ? railSupMap.get(p.proveedor_nombre.toLowerCase().trim()) : null;

      const payload = {
        nombre: p.nombre,
        descripcion: p.descripcion,
        categoria_id: catId,
        proveedor_id: supId,
        precio_costo: parseFloat(p.precio_costo) || 0,
        precio_base: parseFloat(p.precio_base) || 0,
        tipo_impuesto: p.tipo_impuesto || 'ISV_15',
        precio_incluye_isv: p.precio_incluye_isv ? 1 : 0,
        imagen_url: finalImageUrl,
        variantes: (p.variantes || []).map((v) => ({
          sku: v.sku,
          codigo_barras: v.codigo_barras,
          talla: v.talla,
          color: v.color,
          precio_costo: parseFloat(v.precio_costo) || 0,
          precio_venta: parseFloat(v.precio_venta) || 0,
          precio_incluye_isv: v.precio_incluye_isv ? 1 : 0,
          descuento_porcentaje: parseFloat(v.descuento_porcentaje) || 0,
          precio_con_descuento: v.precio_con_descuento ? parseFloat(v.precio_con_descuento) : null,
          stock: v.stock || 0,
          stock_minimo: v.stock_minimo || 2,
          imagen_url: finalImageUrl
        }))
      };

      const res = await fetch(`${RAILWAY_BASE}/productos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${railwayToken}` },
        body: JSON.stringify(payload)
      }).then((r) => r.json());

      console.log(`   -> "${p.nombre}":`, res.success ? 'OK' : res.message);
    } else if (localImgFile) {
      const healthy = await isRailwayImageHealthy(existingRail.imagen_url);
      if (!healthy) {
        console.log(`🛠️ Restaurando imagen rota en Railway para "${p.nombre}" (ID ${existingRail.id})...`);
        const newUrl = await uploadImageToRailway(localImgFile, railwayToken);
        const upd = await fetch(`${RAILWAY_BASE}/productos/${existingRail.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${railwayToken}` },
          body: JSON.stringify({ imagen_url: newUrl })
        }).then((r) => r.json());
        console.log(`   -> Imagen actualizada (${newUrl}):`, upd.success ? 'OK' : upd.message);
      }
    }
  }

  const finalCheck = await fetch(`${RAILWAY_BASE}/productos?estado=ACTIVO&limit=100`, {
    headers: { Authorization: `Bearer ${railwayToken}` }
  }).then((r) => r.json());

  console.log(`✅ Railway ahora tiene ${finalCheck.data?.length} productos activos:`);
  for (const prod of finalCheck.data || []) {
    console.log(`   - ${prod.id}. ${prod.nombre} | img: ${prod.imagen_url || 'N/A'}`);
  }
}

sync().catch(console.error);
