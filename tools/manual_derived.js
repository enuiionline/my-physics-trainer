/* Ручные выводы для формул, которые не являются одночленами.
   Каждая запись: [левая часть (tex), L(v), правая часть (tex), R(v)].
   vv(key) даёт левую часть «величина». Всё проверяется численно генератором. */
module.exports = function (ctx) {
  const { varTex, cA, sA } = ctx;
  const vv = k => [varTex(k), v => v[k]];
  const E = (k, rhs, fn) => [...vv(k), rhs, fn];
  const X = (lhs, L, rhs, R) => [lhs, L, rhs, R];
  const D = {};
  D["Координата при равномерном прямолинейном движении"] = {
    ok: [E("vx", "\\frac{x − x_0}{t}", v => (v.x - v.x0) / v.t), E("t", "\\frac{x − x_0}{υ_x}", v => (v.x - v.x0) / v.vx), E("x0", "x − υ_xt", v => v.x - v.vx * v.t)],
    bad: [E("vx", "\\frac{x + x_0}{t}", v => (v.x + v.x0) / v.t), E("x0", "x + υ_xt", v => v.x + v.vx * v.t), E("t", "\\frac{υ_x}{x − x_0}", v => v.vx / (v.x - v.x0))]
  };
  D["Координата при равноускоренном движении"] = {
    ok: [E("x0", "x − υ_{0x}t − \\frac{a_xt^2}{2}", v => v.x - v.v0x * v.t - v.ax * v.t ** 2 / 2),
         E("ax", "\\frac{2(x − x_0 − υ_{0x}t)}{t^2}", v => 2 * (v.x - v.x0 - v.v0x * v.t) / v.t ** 2),
         E("v0x", "\\frac{x − x_0}{t} − \\frac{a_xt}{2}", v => (v.x - v.x0) / v.t - v.ax * v.t / 2)],
    bad: [E("ax", "\\frac{x − x_0 − υ_{0x}t}{t^2}", v => (v.x - v.x0 - v.v0x * v.t) / v.t ** 2),
          E("x0", "x + υ_{0x}t + \\frac{a_xt^2}{2}", v => v.x + v.v0x * v.t + v.ax * v.t ** 2 / 2),
          E("v0x", "\\frac{x − x_0}{t} + \\frac{a_xt}{2}", v => (v.x - v.x0) / v.t + v.ax * v.t / 2)]
  };
  D["Скорость при равноускоренном движении"] = {
    ok: [E("ax", "\\frac{υ_x − υ_{0x}}{t}", v => (v.vx - v.v0x) / v.t), E("t", "\\frac{υ_x − υ_{0x}}{a_x}", v => (v.vx - v.v0x) / v.ax), E("v0x", "υ_x − a_xt", v => v.vx - v.ax * v.t)],
    bad: [E("ax", "\\frac{υ_x + υ_{0x}}{t}", v => (v.vx + v.v0x) / v.t), E("t", "\\frac{a_x}{υ_x − υ_{0x}}", v => v.ax / (v.vx - v.v0x)), E("v0x", "υ_x + a_xt", v => v.vx + v.ax * v.t)]
  };
  D["Связь скоростей, ускорения и перемещения"] = {
    ok: [E("dx", "\\frac{υ_x^2 − υ_{0x}^2}{2a_x}", v => (v.vx ** 2 - v.v0x ** 2) / (2 * v.ax)), E("ax", "\\frac{υ_x^2 − υ_{0x}^2}{2Δx}", v => (v.vx ** 2 - v.v0x ** 2) / (2 * v.dx)),
         E("vx", "\\sqrt{υ_{0x}^2 + 2a_xΔx}", v => Math.sqrt(v.v0x ** 2 + 2 * v.ax * v.dx))],
    bad: [E("dx", "\\frac{υ_x − υ_{0x}}{2a_x}", v => (v.vx - v.v0x) / (2 * v.ax)), E("ax", "\\frac{υ_x^2 − υ_{0x}^2}{Δx}", v => (v.vx ** 2 - v.v0x ** 2) / v.dx),
          E("vx", "υ_{0x} + 2a_xΔx", v => v.v0x + 2 * v.ax * v.dx)]
  };
  D["Путь при равноускоренном движении в одном направлении"] = {
    ok: [E("t", "\\frac{2S}{υ_1 + υ_2}", v => 2 * v.S / (v.v1 + v.v2)), E("v2", "\\frac{2S}{t} − υ_1", v => 2 * v.S / v.t - v.v1), E("v1", "\\frac{2S}{t} − υ_2", v => 2 * v.S / v.t - v.v2)],
    bad: [E("t", "\\frac{S}{υ_1 + υ_2}", v => v.S / (v.v1 + v.v2)), E("v2", "\\frac{S}{t} − υ_1", v => v.S / v.t - v.v1), E("t", "\\frac{υ_1 + υ_2}{2S}", v => (v.v1 + v.v2) / (2 * v.S))]
  };
  D["Координата y тела, брошенного под углом к горизонту"] = {
    ok: [E("y0", "y − υ_0\\sin α·t + \\frac{gt^2}{2}", v => v.y - v.v0 * sA * v.t + v.g * v.t ** 2 / 2),
         E("v0", "\\frac{y − y_0 + \\frac{gt^2}{2}}{t\\sin α}", v => (v.y - v.y0 + v.g * v.t ** 2 / 2) / (v.t * sA)),
         E("g", "\\frac{2(y_0 + υ_0\\sin α·t − y)}{t^2}", v => 2 * (v.y0 + v.v0 * sA * v.t - v.y) / v.t ** 2)],
    bad: [E("y0", "y + υ_0\\sin α·t − \\frac{gt^2}{2}", v => v.y + v.v0 * sA * v.t - v.g * v.t ** 2 / 2),
          E("v0", "\\frac{y − y_0 − \\frac{gt^2}{2}}{t\\sin α}", v => (v.y - v.y0 - v.g * v.t ** 2 / 2) / (v.t * sA)),
          E("g", "\\frac{2(y − y_0 − υ_0\\sin α·t)}{t^2}", v => 2 * (v.y - v.y0 - v.v0 * sA * v.t) / v.t ** 2)]
  };
  D["Координата x тела, брошенного под углом к горизонту"] = {
    ok: [E("v0", "\\frac{x − x_0}{t\\cos α}", v => (v.x - v.x0) / (v.t * cA)), E("t", "\\frac{x − x_0}{υ_0\\cos α}", v => (v.x - v.x0) / (v.v0 * cA)), E("x0", "x − υ_0\\cos α·t", v => v.x - v.v0 * cA * v.t)],
    bad: [E("v0", "\\frac{(x − x_0)\\cos α}{t}", v => (v.x - v.x0) * cA / v.t), E("t", "\\frac{x + x_0}{υ_0\\cos α}", v => (v.x + v.x0) / (v.v0 * cA)), E("x0", "x + υ_0\\cos α·t", v => v.x + v.v0 * cA * v.t)]
  };
  D["Ускорение свободного падения на высоте h"] = {
    ok: [E("M", "\\frac{g_h(R_0 + h)^2}{G}", v => v.gh * (v.R0 + v.h) ** 2 / v.G), E("h", "\\sqrt{\\frac{GM}{g_h}} − R_0", v => Math.sqrt(v.G * v.M / v.gh) - v.R0),
         E("G", "\\frac{g_h(R_0 + h)^2}{M}", v => v.gh * (v.R0 + v.h) ** 2 / v.M)],
    bad: [E("M", "\\frac{G(R_0 + h)^2}{g_h}", v => v.G * (v.R0 + v.h) ** 2 / v.gh), E("h", "\\sqrt{\\frac{GM}{g_h}} + R_0", v => Math.sqrt(v.G * v.M / v.gh) + v.R0),
          E("M", "\\frac{g_h(R_0 + h)}{G}", v => v.gh * (v.R0 + v.h) / v.G)]
  };
  D["Координата центра масс системы двух тел"] = {
    ok: [E("x1", "\\frac{x_{ц.м.}(m_1 + m_2) − m_2x_2}{m_1}", v => (v.xc * (v.m1 + v.m2) - v.m2 * v.x2) / v.m1),
         E("x2", "\\frac{x_{ц.м.}(m_1 + m_2) − m_1x_1}{m_2}", v => (v.xc * (v.m1 + v.m2) - v.m1 * v.x1) / v.m2)],
    bad: [E("x1", "\\frac{x_{ц.м.}(m_1 + m_2) + m_2x_2}{m_1}", v => (v.xc * (v.m1 + v.m2) + v.m2 * v.x2) / v.m1),
          E("x2", "\\frac{x_{ц.м.}(m_1 + m_2) − m_1x_1}{m_1}", v => (v.xc * (v.m1 + v.m2) - v.m1 * v.x1) / v.m1),
          E("x1", "\\frac{x_{ц.м.}m_1 − m_2x_2}{m_1 + m_2}", v => (v.xc * v.m1 - v.m2 * v.x2) / (v.m1 + v.m2))]
  };
  D["Давление в покоящейся жидкости"] = {
    ok: [E("h", "\\frac{p − p_0}{ρ_жg}", v => (v.p - v.p0) / (v.rhoL * v.g)), E("rhoL", "\\frac{p − p_0}{gh}", v => (v.p - v.p0) / (v.g * v.h)), E("p0", "p − ρ_жgh", v => v.p - v.rhoL * v.g * v.h)],
    bad: [E("h", "\\frac{p + p_0}{ρ_жg}", v => (v.p + v.p0) / (v.rhoL * v.g)), E("h", "\\frac{(p − p_0)ρ_ж}{g}", v => (v.p - v.p0) * v.rhoL / v.g), E("p0", "p + ρ_жgh", v => v.p + v.rhoL * v.g * v.h)]
  };
  D["Закон сохранения импульса для двух тел"] = {
    ok: [E("v1a", "\\frac{m_1υ_1 + m_2υ_2 − m_2υ_2'}{m_1}", v => (v.m1 * v.v1b + v.m2 * v.v2b - v.m2 * v.v2a) / v.m1),
         E("v2a", "\\frac{m_1υ_1 + m_2υ_2 − m_1υ_1'}{m_2}", v => (v.m1 * v.v1b + v.m2 * v.v2b - v.m1 * v.v1a) / v.m2),
         E("m1", "\\frac{m_2(υ_2' − υ_2)}{υ_1 − υ_1'}", v => v.m2 * (v.v2a - v.v2b) / (v.v1b - v.v1a))],
    bad: [E("v1a", "\\frac{m_1υ_1 − m_2υ_2 + m_2υ_2'}{m_1}", v => (v.m1 * v.v1b - v.m2 * v.v2b + v.m2 * v.v2a) / v.m1),
          E("v2a", "\\frac{m_1υ_1 + m_2υ_2 − m_1υ_1'}{m_1}", v => (v.m1 * v.v1b + v.m2 * v.v2b - v.m1 * v.v1a) / v.m1),
          E("m1", "\\frac{m_2(υ_2 − υ_2')}{υ_1 − υ_1'}", v => v.m2 * (v.v2b - v.v2a) / (v.v1b - v.v1a))]
  };
  D["Уравнение гармонических колебаний"] = {
    ok: [E("Aa", "\\frac{x}{\\sin(ωt + φ_0)}", v => v.xo / Math.sin(v.wc * v.t + v.phi0)), X("\\sin(ωt + φ_0)", v => Math.sin(v.wc * v.t + v.phi0), "\\frac{x}{A}", v => v.xo / v.Aa)],
    bad: [E("Aa", "x\\sin(ωt + φ_0)", v => v.xo * Math.sin(v.wc * v.t + v.phi0)), X("\\sin(ωt + φ_0)", v => Math.sin(v.wc * v.t + v.phi0), "\\frac{A}{x}", v => v.Aa / v.xo),
          E("Aa", "\\frac{\\sin(ωt + φ_0)}{x}", v => Math.sin(v.wc * v.t + v.phi0) / v.xo)]
  };
  D["Абсолютная температура"] = {
    ok: [E("tc", "T − 273", v => v.Tk - 273)],
    bad: [E("tc", "T + 273", v => v.Tk + 273), E("tc", "273 − T", v => 273 - v.Tk)]
  };
  D["Первый закон термодинамики"] = {
    ok: [E("dU", "Q − A", v => v.Q - v.Ag), E("Ag", "Q − ΔU", v => v.Q - v.dU)],
    bad: [E("dU", "Q + A", v => v.Q + v.Ag), E("Ag", "ΔU − Q", v => v.dU - v.Q), E("dU", "A − Q", v => v.Ag - v.Q)]
  };
  D["Максимальный КПД (цикл Карно)"] = {
    ok: [E("etaK", "1 − \\frac{T_х}{T_н}", v => 1 - v.Tx / v.Tn), E("Tx", "T_н(1 − η_{max})", v => v.Tn * (1 - v.etaK)), E("Tn", "\\frac{T_х}{1 − η_{max}}", v => v.Tx / (1 - v.etaK))],
    bad: [E("etaK", "1 − \\frac{T_н}{T_х}", v => 1 - v.Tn / v.Tx), E("Tx", "T_н(1 + η_{max})", v => v.Tn * (1 + v.etaK)), E("Tn", "\\frac{T_х}{1 + η_{max}}", v => v.Tx / (1 + v.etaK))]
  };
  D["Уравнение теплового баланса для двух тел"] = {
    ok: [E("th", "\\frac{c_1m_1t_1 + c_2m_2t_2}{c_1m_1 + c_2m_2}", v => (v.c1 * v.m1 * v.t1 + v.c2 * v.m2 * v.t2) / (v.c1 * v.m1 + v.c2 * v.m2)),
         E("c1", "\\frac{c_2m_2(t_2 − θ)}{m_1(θ − t_1)}", v => v.c2 * v.m2 * (v.t2 - v.th) / (v.m1 * (v.th - v.t1))),
         E("t2", "θ + \\frac{c_1m_1(θ − t_1)}{c_2m_2}", v => v.th + v.c1 * v.m1 * (v.th - v.t1) / (v.c2 * v.m2))],
    bad: [E("th", "\\frac{c_1m_1t_1 + c_2m_2t_2}{c_1 + c_2}", v => (v.c1 * v.m1 * v.t1 + v.c2 * v.m2 * v.t2) / (v.c1 + v.c2)),
          E("c1", "\\frac{c_2m_2(θ − t_2)}{m_1(θ − t_1)}", v => v.c2 * v.m2 * (v.th - v.t2) / (v.m1 * (v.th - v.t1))),
          E("th", "\\frac{t_1 + t_2}{2}", v => (v.t1 + v.t2) / 2)]
  };
  D["Параллельное соединение конденсаторов"] = {
    ok: [E("C1", "C − C_2", v => v.C - v.C2), E("C2", "C − C_1", v => v.C - v.C1)],
    bad: [E("C1", "C + C_2", v => v.C + v.C2), E("C1", "C_2 − C", v => v.C2 - v.C), E("C", "\\frac{C_1C_2}{C_1 + C_2}", v => v.C1 * v.C2 / (v.C1 + v.C2))]
  };
  D["Последовательное соединение конденсаторов"] = {
    ok: [E("C", "\\frac{C_1C_2}{C_1 + C_2}", v => v.C1 * v.C2 / (v.C1 + v.C2)), E("C1", "\\frac{CC_2}{C_2 − C}", v => v.C * v.C2 / (v.C2 - v.C))],
    bad: [E("C", "C_1 + C_2", v => v.C1 + v.C2), E("C", "\\frac{C_1 + C_2}{C_1C_2}", v => (v.C1 + v.C2) / (v.C1 * v.C2)), E("C1", "\\frac{CC_2}{C − C_2}", v => v.C * v.C2 / (v.C - v.C2))]
  };
  D["Закон Ома для полной цепи"] = {
    ok: [E("emf", "I(R + r)", v => v.I * (v.Rr + v.rin)), E("Rr", "\\frac{ℰ}{I} − r", v => v.emf / v.I - v.rin), E("rin", "\\frac{ℰ}{I} − R", v => v.emf / v.I - v.Rr)],
    bad: [E("emf", "I(R − r)", v => v.I * (v.Rr - v.rin)), E("Rr", "\\frac{ℰ}{I} + r", v => v.emf / v.I + v.rin), E("rin", "\\frac{I}{ℰ} − R", v => v.I / v.emf - v.Rr)]
  };
  D["Параллельное соединение проводников"] = {
    ok: [E("Rr", "\\frac{R_1R_2}{R_1 + R_2}", v => v.R1 * v.R2 / (v.R1 + v.R2)), E("R1", "\\frac{RR_2}{R_2 − R}", v => v.Rr * v.R2 / (v.R2 - v.Rr))],
    bad: [E("Rr", "R_1 + R_2", v => v.R1 + v.R2), E("Rr", "\\frac{R_1 + R_2}{R_1R_2}", v => (v.R1 + v.R2) / (v.R1 * v.R2)), E("R1", "\\frac{RR_2}{R − R_2}", v => v.Rr * v.R2 / (v.Rr - v.R2))]
  };
  D["Последовательное соединение проводников"] = {
    ok: [E("R1", "R − R_2", v => v.Rr - v.R2), E("R2", "R − R_1", v => v.Rr - v.R1)],
    bad: [E("R1", "R + R_2", v => v.Rr + v.R2), E("R2", "R_1 − R", v => v.R1 - v.Rr), E("Rr", "\\frac{R_1R_2}{R_1 + R_2}", v => v.R1 * v.R2 / (v.R1 + v.R2))]
  };
  D["Закон преломления света"] = {
    ok: [E("n2", "\\frac{n_1\\sin α}{\\sin β}", v => v.n1 * Math.sin(v.al) / Math.sin(v.be)), E("n1", "\\frac{n_2\\sin β}{\\sin α}", v => v.n2 * Math.sin(v.be) / Math.sin(v.al)),
         X("\\frac{\\sin α}{\\sin β}", v => Math.sin(v.al) / Math.sin(v.be), "\\frac{n_2}{n_1}", v => v.n2 / v.n1)],
    bad: [E("n2", "\\frac{n_1\\sin β}{\\sin α}", v => v.n1 * Math.sin(v.be) / Math.sin(v.al)), X("\\frac{\\sin α}{\\sin β}", v => Math.sin(v.al) / Math.sin(v.be), "\\frac{n_1}{n_2}", v => v.n1 / v.n2),
          X("\\sin β", v => Math.sin(v.be), "\\frac{n_2\\sin α}{n_1}", v => v.n2 * Math.sin(v.al) / v.n1)]
  };
  D["Предельный угол полного внутреннего отражения"] = {
    ok: [E("n1", "\\frac{n_2}{\\sin α_{пр}}", v => v.n2 / Math.sin(v.apr)), E("n2", "n_1\\sin α_{пр}", v => v.n1 * Math.sin(v.apr))],
    bad: [E("n1", "n_2\\sin α_{пр}", v => v.n2 * Math.sin(v.apr)), E("n2", "\\frac{n_1}{\\sin α_{пр}}", v => v.n1 / Math.sin(v.apr)), X("\\sin α_{пр}", v => Math.sin(v.apr), "\\frac{n_1}{n_2}", v => v.n1 / v.n2)]
  };
  D["Формула тонкой линзы"] = {
    ok: [E("Ff", "\\frac{df}{d + f}", v => v.dl * v.fl / (v.dl + v.fl)), E("fl", "\\frac{dF}{d − F}", v => v.dl * v.Ff / (v.dl - v.Ff)), E("dl", "\\frac{fF}{f − F}", v => v.fl * v.Ff / (v.fl - v.Ff))],
    bad: [E("Ff", "d + f", v => v.dl + v.fl), E("Ff", "\\frac{d + f}{df}", v => (v.dl + v.fl) / (v.dl * v.fl)), E("fl", "\\frac{dF}{F − d}", v => v.dl * v.Ff / (v.Ff - v.dl))]
  };
  D["Условие главных максимумов дифракционной решётки"] = {
    ok: [E("lam", "\\frac{d\\sin φ}{m}", v => v.dg * Math.sin(v.phg) / v.ko), E("dg", "\\frac{mλ}{\\sin φ}", v => v.ko * v.lam / Math.sin(v.phg)), X("\\sin φ", v => Math.sin(v.phg), "\\frac{mλ}{d}", v => v.ko * v.lam / v.dg)],
    bad: [E("lam", "md\\sin φ", v => v.ko * v.dg * Math.sin(v.phg)), X("\\sin φ", v => Math.sin(v.phg), "\\frac{d}{mλ}", v => v.dg / (v.ko * v.lam)), E("dg", "mλ\\sin φ", v => v.ko * v.lam * Math.sin(v.phg))]
  };
  D["Уравнение Эйнштейна для фотоэффекта"] = {
    ok: [E("Aout", "hν − \\frac{mυ_{max}^2}{2}", v => v.hP * v.nu - v.me * v.vemax ** 2 / 2), E("vemax", "\\sqrt{\\frac{2(hν − A_{вых})}{m}}", v => Math.sqrt(2 * (v.hP * v.nu - v.Aout) / v.me)),
         E("nu", "\\frac{A_{вых} + \\frac{mυ_{max}^2}{2}}{h}", v => (v.Aout + v.me * v.vemax ** 2 / 2) / v.hP)],
    bad: [E("Aout", "hν + \\frac{mυ_{max}^2}{2}", v => v.hP * v.nu + v.me * v.vemax ** 2 / 2), E("vemax", "\\sqrt{\\frac{hν − A_{вых}}{2m}}", v => Math.sqrt((v.hP * v.nu - v.Aout) / (2 * v.me))),
          E("vemax", "\\sqrt{\\frac{2(hν + A_{вых})}{m}}", v => Math.sqrt(2 * (v.hP * v.nu + v.Aout) / v.me))]
  };
  D["Постулат Бора о частотах"] = {
    ok: [E("nu", "\\frac{E_n − E_m}{h}", v => (v.En - v.Em) / v.hP), E("Em", "E_n − hν", v => v.En - v.hP * v.nu), E("En", "E_m + hν", v => v.Em + v.hP * v.nu)],
    bad: [E("nu", "h(E_n − E_m)", v => v.hP * (v.En - v.Em)), E("Em", "E_n + hν", v => v.En + v.hP * v.nu), E("En", "E_m − hν", v => v.Em - v.hP * v.nu)]
  };
  D["Закон радиоактивного распада"] = {
    ok: [E("N0", "N·2^{\\frac{t}{T}}", v => v.Nt * 2 ** (v.t / v.Th)), X("\\frac{N}{N_0}", v => v.Nt / v.N0, "2^{−\\frac{t}{T}}", v => 2 ** (-v.t / v.Th))],
    bad: [E("N0", "N·2^{−\\frac{t}{T}}", v => v.Nt * 2 ** (-v.t / v.Th)), X("\\frac{N}{N_0}", v => v.Nt / v.N0, "2^{\\frac{t}{T}}", v => 2 ** (v.t / v.Th)), E("N0", "N·2^{\\frac{T}{t}}", v => v.Nt * 2 ** (v.Th / v.t))]
  };
  D["Массовое число ядра"] = {
    ok: [E("Nn", "A − Z", v => v.Am - v.Z), E("Z", "A − N", v => v.Am - v.Nn)],
    bad: [E("Nn", "A + Z", v => v.Am + v.Z), E("Z", "N − A", v => v.Nn - v.Am)]
  };
  /* одночлен, но с особой записью среднего квадрата скорости */
  D["Основное уравнение МКТ"] = {
    ok: [X("\\bar{υ^2}", v => v.vm ** 2, "\\frac{3p}{m_0n}", v => 3 * v.pg / (v.m0 * v.n)), E("n", "\\frac{3p}{m_0\\bar{υ^2}}", v => 3 * v.pg / (v.m0 * v.vm ** 2)),
         E("m0", "\\frac{3p}{n\\bar{υ^2}}", v => 3 * v.pg / (v.n * v.vm ** 2))],
    bad: [X("\\bar{υ^2}", v => v.vm ** 2, "\\frac{p}{3m_0n}", v => v.pg / (3 * v.m0 * v.n)), E("n", "\\frac{3pm_0}{\\bar{υ^2}}", v => 3 * v.pg * v.m0 / v.vm ** 2),
          E("m0", "\\frac{p}{3n\\bar{υ^2}}", v => v.pg / (3 * v.n * v.vm ** 2))]
  };

  /* ===== новые формулы (список 2026) ===== */
  D["Перемещение при равноускоренном движении"] = {
    ok: [E("ax", "\\frac{2(Δx − υ_{0x}t)}{t^2}", v => 2 * (v.dx - v.v0x * v.t) / v.t ** 2), E("v0x", "\\frac{Δx}{t} − \\frac{a_xt}{2}", v => v.dx / v.t - v.ax * v.t / 2)],
    bad: [E("ax", "\\frac{Δx − υ_{0x}t}{t^2}", v => (v.dx - v.v0x * v.t) / v.t ** 2), E("v0x", "\\frac{Δx}{t} + \\frac{a_xt}{2}", v => v.dx / v.t + v.ax * v.t / 2),
          E("ax", "\\frac{2(Δx + υ_{0x}t)}{t^2}", v => 2 * (v.dx + v.v0x * v.t) / v.t ** 2)]
  };
  D["Вертикальная проекция скорости тела, брошенного под углом"] = {
    ok: [E("t", "\\frac{υ_0\\sin α − υ_y}{g}", v => (v.v0 * sA - v.vy) / v.g), E("v0", "\\frac{υ_y + gt}{\\sin α}", v => (v.vy + v.g * v.t) / sA), E("g", "\\frac{υ_0\\sin α − υ_y}{t}", v => (v.v0 * sA - v.vy) / v.t)],
    bad: [E("t", "\\frac{υ_y − υ_0\\sin α}{g}", v => (v.vy - v.v0 * sA) / v.g), E("v0", "\\frac{υ_y − gt}{\\sin α}", v => (v.vy - v.g * v.t) / sA), E("t", "\\frac{υ_0\\sin α + υ_y}{g}", v => (v.v0 * sA + v.vy) / v.g)]
  };
  D["Механическая энергия"] = {
    ok: [E("Ek", "E_{мех} − E_{пот}", v => v.Emech - v.Ep), E("Ep", "E_{мех} − E_{кин}", v => v.Emech - v.Ek)],
    bad: [E("Ek", "E_{мех} + E_{пот}", v => v.Emech + v.Ep), E("Ep", "E_{кин} − E_{мех}", v => v.Ek - v.Emech)]
  };
  D["Скорость при гармонических колебаниях"] = {
    ok: [E("Aa", "\\frac{υ_x}{ω\\cos(ωt + φ_0)}", v => v.vxo / (v.wc * Math.cos(v.wc * v.t + v.phi0))), X("\\cos(ωt + φ_0)", v => Math.cos(v.wc * v.t + v.phi0), "\\frac{υ_x}{Aω}", v => v.vxo / (v.Aa * v.wc))],
    bad: [E("Aa", "\\frac{υ_xω}{\\cos(ωt + φ_0)}", v => v.vxo * v.wc / Math.cos(v.wc * v.t + v.phi0)), X("\\cos(ωt + φ_0)", v => Math.cos(v.wc * v.t + v.phi0), "\\frac{Aω}{υ_x}", v => v.Aa * v.wc / v.vxo),
          E("Aa", "\\frac{υ_x\\cos(ωt + φ_0)}{ω}", v => v.vxo * Math.cos(v.wc * v.t + v.phi0) / v.wc)]
  };
  D["Ускорение при гармонических колебаниях"] = {
    ok: [E("Aa", "−\\frac{a_x}{ω^2\\sin(ωt + φ_0)}", v => -v.axo / (v.wc ** 2 * Math.sin(v.wc * v.t + v.phi0))), X("\\sin(ωt + φ_0)", v => Math.sin(v.wc * v.t + v.phi0), "−\\frac{a_x}{Aω^2}", v => -v.axo / (v.Aa * v.wc ** 2))],
    bad: [E("Aa", "\\frac{a_x}{ω^2\\sin(ωt + φ_0)}", v => v.axo / (v.wc ** 2 * Math.sin(v.wc * v.t + v.phi0))), X("\\sin(ωt + φ_0)", v => Math.sin(v.wc * v.t + v.phi0), "−\\frac{Aω^2}{a_x}", v => -v.Aa * v.wc ** 2 / v.axo),
          E("Aa", "−\\frac{a_xω^2}{\\sin(ωt + φ_0)}", v => -v.axo * v.wc ** 2 / Math.sin(v.wc * v.t + v.phi0))]
  };
  D["Полная механическая энергия колебаний"] = {
    ok: [E("v", "\\sqrt{\\frac{2E − kx^2}{m}}", v => Math.sqrt((2 * v.Eosc - v.k * v.xo ** 2) / v.m)), E("xo", "\\sqrt{\\frac{2E − mυ^2}{k}}", v => Math.sqrt((2 * v.Eosc - v.m * v.v ** 2) / v.k)),
         E("k", "\\frac{2E − mυ^2}{x^2}", v => (2 * v.Eosc - v.m * v.v ** 2) / v.xo ** 2)],
    bad: [E("v", "\\sqrt{\\frac{E − kx^2}{m}}", v => Math.sqrt((v.Eosc - v.k * v.xo ** 2) / v.m)), E("xo", "\\sqrt{\\frac{2E + mυ^2}{k}}", v => Math.sqrt((2 * v.Eosc + v.m * v.v ** 2) / v.k)),
          E("k", "\\frac{2E − mυ^2}{x}", v => (2 * v.Eosc - v.m * v.v ** 2) / v.xo)]
  };
  D["Средняя кинетическая энергия молекулы через скорость"] = {
    ok: [X("\\bar{υ^2}", v => v.vm ** 2, "\\frac{2\\bar{ε}}{m_0}", v => 2 * v.eps / v.m0), E("m0", "\\frac{2\\bar{ε}}{\\bar{υ^2}}", v => 2 * v.eps / v.vm ** 2)],
    bad: [X("\\bar{υ^2}", v => v.vm ** 2, "\\frac{\\bar{ε}}{2m_0}", v => v.eps / (2 * v.m0)), E("m0", "\\frac{\\bar{ε}}{2\\bar{υ^2}}", v => v.eps / (2 * v.vm ** 2)), X("\\bar{υ^2}", v => v.vm ** 2, "2\\bar{ε}m_0", v => 2 * v.eps * v.m0)]
  };
  D["КПД через теплоту нагревателя и холодильника"] = {
    ok: [E("Qx", "Q_н(1 − η)", v => v.Qn * (1 - v.eta)), E("Qn", "\\frac{Q_х}{1 − η}", v => v.Qx / (1 - v.eta)), E("eta", "1 − \\frac{Q_х}{Q_н}", v => 1 - v.Qx / v.Qn)],
    bad: [E("Qx", "Q_н(1 + η)", v => v.Qn * (1 + v.eta)), E("Qn", "\\frac{Q_х}{1 + η}", v => v.Qx / (1 + v.eta)), E("eta", "1 − \\frac{Q_н}{Q_х}", v => 1 - v.Qn / v.Qx)]
  };
  D["Разность потенциалов"] = {
    ok: [E("Ae", "q(φ_1 − φ_2)", v => v.qe * (v.phi1 - v.phi2)), E("qe", "\\frac{A}{φ_1 − φ_2}", v => v.Ae / (v.phi1 - v.phi2)), E("phi2", "φ_1 − \\frac{A}{q}", v => v.phi1 - v.Ae / v.qe)],
    bad: [E("Ae", "q(φ_2 − φ_1)", v => v.qe * (v.phi2 - v.phi1)), E("qe", "\\frac{φ_1 − φ_2}{A}", v => (v.phi1 - v.phi2) / v.Ae), E("phi2", "φ_1 + \\frac{A}{q}", v => v.phi1 + v.Ae / v.qe)]
  };
  D["Напряжение как разность потенциалов"] = {
    ok: [E("phi1", "U + φ_2", v => v.Ue + v.phi2), E("phi2", "φ_1 − U", v => v.phi1 - v.Ue)],
    bad: [E("phi1", "φ_2 − U", v => v.phi2 - v.Ue), E("phi2", "φ_1 + U", v => v.phi1 + v.Ue), E("phi2", "U − φ_1", v => v.Ue - v.phi1)]
  };
  D["Напряжение на внешнем участке цепи"] = {
    ok: [E("emf", "U + Ir", v => v.Ue + v.I * v.rin), E("rin", "\\frac{ℰ − U}{I}", v => (v.emf - v.Ue) / v.I), E("I", "\\frac{ℰ − U}{r}", v => (v.emf - v.Ue) / v.rin)],
    bad: [E("emf", "U − Ir", v => v.Ue - v.I * v.rin), E("rin", "\\frac{U − ℰ}{I}", v => (v.Ue - v.emf) / v.I), E("I", "\\frac{ℰ + U}{r}", v => (v.emf + v.Ue) / v.rin)]
  };
  D["Предельный угол при переходе в воздух"] = {
    ok: [E("nabs", "\\frac{1}{\\sin α_{пр}}", v => 1 / Math.sin(v.apr))],
    bad: [E("nabs", "\\sin α_{пр}", v => Math.sin(v.apr)), X("\\sin α_{пр}", v => Math.sin(v.apr), "n", v => v.nabs)]
  };
  D["Условие интерференционного минимума"] = {
    ok: [E("lam", "\\frac{2Δ}{2m + 1}", v => 2 * v.Dl / (2 * v.ko + 1)), E("ko", "\\frac{Δ}{λ} − \\frac{1}{2}", v => v.Dl / v.lam - 0.5)],
    bad: [E("lam", "\\frac{Δ}{2m + 1}", v => v.Dl / (2 * v.ko + 1)), E("ko", "\\frac{Δ}{λ} + \\frac{1}{2}", v => v.Dl / v.lam + 0.5), E("lam", "2Δ(2m + 1)", v => 2 * v.Dl * (2 * v.ko + 1))]
  };
  D["Длина волны фотона при переходе атома"] = {
    ok: [X("E_n − E_m", v => v.En - v.Em, "\\frac{hc}{λ}", v => v.hP * v.cl / v.lam), E("Em", "E_n − \\frac{hc}{λ}", v => v.En - v.hP * v.cl / v.lam), E("En", "E_m + \\frac{hc}{λ}", v => v.Em + v.hP * v.cl / v.lam)],
    bad: [X("E_n − E_m", v => v.En - v.Em, "\\frac{hλ}{c}", v => v.hP * v.lam / v.cl), E("Em", "E_n + \\frac{hc}{λ}", v => v.En + v.hP * v.cl / v.lam), E("En", "E_m − \\frac{hc}{λ}", v => v.Em - v.hP * v.cl / v.lam)]
  };
  D["Закон радиоактивного распада для массы"] = {
    ok: [E("m0r", "m·2^{\\frac{t}{T}}", v => v.mt * 2 ** (v.t / v.Th)), X("\\frac{m}{m_0}", v => v.mt / v.m0r, "2^{−\\frac{t}{T}}", v => 2 ** (-v.t / v.Th))],
    bad: [E("m0r", "m·2^{−\\frac{t}{T}}", v => v.mt * 2 ** (-v.t / v.Th)), X("\\frac{m}{m_0}", v => v.mt / v.m0r, "2^{\\frac{t}{T}}", v => 2 ** (v.t / v.Th)), E("m0r", "m·2^{\\frac{T}{t}}", v => v.mt * 2 ** (v.Th / v.t))]
  };
  return D;
};
