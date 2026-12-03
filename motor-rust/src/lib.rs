//! Núcleo del motor de Bogotá en píxeles, compilado a WebAssembly.
//!
//! Hace solo los bucles que recorren píxeles, que es donde se va el tiempo:
//! triángulos con luz interpolada, sombras de triángulos y esferas.
//! Todo lo demás (escenas, mallas, cámara, gente) sigue en JavaScript.
//! Los búferes (color, profundidad, máscara de sombras) viven en la memoria de este módulo
//! y JavaScript los ve como arreglos tipados encima de esa misma memoria, sin copiar.
//!
//! Las fórmulas son las mismas de engine.js y malla.js, para que la imagen salga igual.

use std::ptr::addr_of_mut;

static mut W: usize = 0;
static mut H: usize = 0;
static mut PIX: Vec<u32> = Vec::new();
static mut ZB: Vec<f32> = Vec::new();
static mut SOMBRA: Vec<u8> = Vec::new();
/// rampa de 5 tonos del color actual: JavaScript la escribe aquí antes de cada llamada
static mut RAMPA: [u32; 5] = [0; 5];

const BAYER: [f64; 16] = {
    let m = [0., 8., 2., 10., 12., 4., 14., 6., 3., 11., 1., 9., 15., 7., 13., 5.];
    let mut out = [0.; 16];
    let mut i = 0;
    while i < 16 {
        out[i] = (m[i] + 0.5) / 16.;
        i += 1;
    }
    out
};

#[inline(always)]
fn bayer(ix: usize, iy: usize) -> f64 {
    BAYER[(iy & 3) * 4 + (ix & 3)]
}

#[inline(always)]
fn hash(x: f64, y: f64) -> f64 {
    let s = (x * 127.1 + y * 311.7).sin() * 43758.5453;
    s - s.floor()
}

/// reserva los búferes para un lienzo de w×h. Se llama una vez, antes de pedir los punteros.
#[no_mangle]
pub extern "C" fn iniciar(w: usize, h: usize) {
    unsafe {
        W = w;
        H = h;
        *addr_of_mut!(PIX) = vec![0; w * h];
        *addr_of_mut!(ZB) = vec![-1e9; w * h];
        *addr_of_mut!(SOMBRA) = vec![0; w * h];
    }
}
#[no_mangle]
pub extern "C" fn ptr_pix() -> *mut u32 { unsafe { (*addr_of_mut!(PIX)).as_mut_ptr() } }
#[no_mangle]
pub extern "C" fn ptr_zb() -> *mut f32 { unsafe { (*addr_of_mut!(ZB)).as_mut_ptr() } }
#[no_mangle]
pub extern "C" fn ptr_sombra() -> *mut u8 { unsafe { (*addr_of_mut!(SOMBRA)).as_mut_ptr() } }
#[no_mangle]
pub extern "C" fn ptr_rampa() -> *mut u32 { unsafe { addr_of_mut!(RAMPA) as *mut u32 } }

#[inline(always)]
fn tono(k: f64, minimo: i32) -> usize {
    let k = k.floor() as i32;
    (if k < minimo { minimo } else if k > 4 { 4 } else { k }) as usize
}

/// triángulo ya proyectado (coordenadas de pantalla y profundidad), con la luz de cada vértice.
/// modo: 0 = con tramado, 1 = 'solid' (personas: sin tramado, sin el tono más oscuro), 2 = 'flat'
#[no_mangle]
pub extern "C" fn triangulo(
    sx0: f64, sy0: f64, d0: f64, sx1: f64, sy1: f64, d1: f64, sx2: f64, sy2: f64, d2: f64,
    l0: f64, l1: f64, l2: f64, modo: i32, bias: f64, fade: f64, tramado: f64,
) {
    unsafe {
        let (w, h) = (W, H);
        let pix = &mut *addr_of_mut!(PIX);
        let zb = &mut *addr_of_mut!(ZB);
        let rampa = &*addr_of_mut!(RAMPA);
        let area = (sx1 - sx0) * (sy2 - sy0) - (sy1 - sy0) * (sx2 - sx0);
        if area > -1e-6 && area < 1e-6 { return; }
        let inv = 1. / area;
        let x0 = sx0.min(sx1).min(sx2).floor().max(0.) as usize;
        let x1 = (sx0.max(sx1).max(sx2).ceil()).min(w as f64 - 1.);
        let y0 = sy0.min(sy1).min(sy2).floor().max(0.) as usize;
        let y1 = (sy0.max(sy1).max(sy2).ceil()).min(h as f64 - 1.);
        if x1 < 0. || y1 < 0. { return; }
        let (x1, y1) = (x1 as usize, y1 as usize);
        let a0 = -(sy2 - sy1) * inv; let b0 = (sx2 - sx1) * inv;
        let a1 = -(sy0 - sy2) * inv; let b1 = (sx0 - sx2) * inv;
        let (px0, py0) = (x0 as f64 + 0.5, y0 as f64 + 0.5);
        let mut f0 = ((sx1 - px0) * (sy2 - py0) - (sy1 - py0) * (sx2 - px0)) * inv;
        let mut f1 = ((sx2 - px0) * (sy0 - py0) - (sy2 - py0) * (sx0 - px0)) * inv;
        let minimo = if modo == 1 { 1 } else { 0 };
        let plano = l0 == l1 && l1 == l2;
        let mut pinto = false;
        let mut iy = y0;
        while iy <= y1 {
            let (mut w0, mut w1) = (f0, f1);
            let mut i = iy * w + x0;
            let mut ix = x0;
            while ix <= x1 {
                let w2 = 1. - w0 - w1;
                if w0 >= -1e-4 && w1 >= -1e-4 && w2 >= -1e-4 {
                    pinto = true;
                    let by = bayer(ix, iy);
                    if !(fade > 0. && by < fade) {
                        let d = w0 * d0 + w1 * d1 + w2 * d2 + bias;
                        if d > zb[i] as f64 {
                            zb[i] = d as f32;
                            let l = if plano { l0 } else { w0 * l0 + w1 * l1 + w2 * l2 };
                            let mut k = l * 4.4 + 0.2;
                            if modo == 0 { k += (by - 0.5) * tramado; }
                            pix[i] = rampa[tono(k, minimo)];
                        }
                    }
                }
                w0 += a0; w1 += a1; i += 1; ix += 1;
            }
            f0 += b0; f1 += b1; iy += 1;
        }
        // un triángulo más chico que un píxel igual deja su píxel
        if !pinto {
            let cx = ((sx0 + sx1 + sx2) / 3.).floor();
            let cy = ((sy0 + sy1 + sy2) / 3.).floor();
            if cx < 0. || cy < 0. || cx >= w as f64 || cy >= h as f64 { return; }
            let (ix, iy) = (cx as usize, cy as usize);
            if fade > 0. && bayer(ix, iy) < fade { return; }
            let i = iy * w + ix;
            let d = (d0 + d1 + d2) / 3. + bias;
            if d > zb[i] as f64 {
                zb[i] = d as f32;
                pix[i] = rampa[tono((l0 + l1 + l2) / 3. * 4.4 + 0.2, minimo)];
            }
        }
    }
}

/// sombra de un triángulo ya aplastado contra el suelo (coordenadas de pantalla)
#[no_mangle]
pub extern "C" fn sombra_triangulo(sx0: f64, sy0: f64, sx1: f64, sy1: f64, sx2: f64, sy2: f64, fuerza: u8) {
    unsafe {
        let (w, h) = (W, H);
        let sombra = &mut *addr_of_mut!(SOMBRA);
        let area = (sx1 - sx0) * (sy2 - sy0) - (sy1 - sy0) * (sx2 - sx0);
        if area > -1e-6 && area < 1e-6 { return; }
        let inv = 1. / area;
        let x0 = sx0.min(sx1).min(sx2).floor().max(0.) as usize;
        let x1 = (sx0.max(sx1).max(sx2).ceil()).min(w as f64 - 1.);
        let y0 = sy0.min(sy1).min(sy2).floor().max(0.) as usize;
        let y1 = (sy0.max(sy1).max(sy2).ceil()).min(h as f64 - 1.);
        if x1 < 0. || y1 < 0. { return; }
        let (x1, y1) = (x1 as usize, y1 as usize);
        let a0 = -(sy2 - sy1) * inv; let b0 = (sx2 - sx1) * inv;
        let a1 = -(sy0 - sy2) * inv; let b1 = (sx0 - sx2) * inv;
        let (px0, py0) = (x0 as f64 + 0.5, y0 as f64 + 0.5);
        let mut f0 = ((sx1 - px0) * (sy2 - py0) - (sy1 - py0) * (sx2 - px0)) * inv;
        let mut f1 = ((sx2 - px0) * (sy0 - py0) - (sy2 - py0) * (sx0 - px0)) * inv;
        let mut iy = y0;
        while iy <= y1 {
            let (mut w0, mut w1) = (f0, f1);
            let mut i = iy * w + x0;
            let mut ix = x0;
            while ix <= x1 {
                if w0 >= 0. && w1 >= 0. && 1. - w0 - w1 >= 0. && sombra[i] < fuerza { sombra[i] = fuerza; }
                w0 += a0; w1 += a1; i += 1; ix += 1;
            }
            f0 += b0; f1 += b1; iy += 1;
        }
    }
}

/// esfera del motor: un disco en pantalla con la luz de arriba a la izquierda.
/// (sx, sy, pd) = centro proyectado y su profundidad; rp = radio en píxeles; r = radio en el mundo.
/// modo: 0 = normal con tramado, 1 = 'solid', 3 = 'rough', 4 = 'gloss'
#[no_mangle]
pub extern "C" fn esfera(sx: f64, sy: f64, pd: f64, rp: f64, r: f64, modo: i32, fade: f64, tramado: f64) {
    unsafe {
        let (w, h) = (W, H);
        let pix = &mut *addr_of_mut!(PIX);
        let zb = &mut *addr_of_mut!(ZB);
        let rampa = &*addr_of_mut!(RAMPA);
        let y0 = (sy - rp).floor().max(0.);
        let y1 = (sy + rp).ceil().min(h as f64 - 1.);
        let x0 = (sx - rp).floor().max(0.);
        let x1 = (sx + rp).ceil().min(w as f64 - 1.);
        if y1 < y0 || x1 < x0 { return; }
        let mut iy = y0 as usize;
        while iy <= y1 as usize {
            let mut ix = x0 as usize;
            while ix <= x1 as usize {
                let dx = (ix as f64 + 0.5 - sx) / rp;
                let dy = (iy as f64 + 0.5 - sy) / rp;
                let nn = dx * dx + dy * dy;
                if nn <= 1. && !(fade > 0. && bayer(ix, iy) < fade) {
                    let nz = (1. - nn).sqrt();
                    let d = pd + r * nz;
                    let i = iy * w + ix;
                    if d > zb[i] as f64 {
                        let mut l = (-0.55 * dx - 0.6 * dy + 0.58 * nz).max(0.).min(1.);
                        if modo == 3 { l += (hash(ix as f64, iy as f64) - 0.5) * 0.55; }
                        if dy > 0.35 { l = l.max(0.12 + dy * 0.24); }
                        zb[i] = d as f32;
                        pix[i] = if modo == 4 && l > 0.9 {
                            0xffe8faff // rgb(255, 250, 232)
                        } else if modo == 1 {
                            rampa[tono(l * 4.4 + 0.2, 1)]
                        } else {
                            rampa[tono(l * 4.4 + 0.2 + (bayer(ix, iy) - 0.5) * tramado, 0)]
                        };
                    }
                }
                ix += 1;
            }
            iy += 1;
        }
    }
}
