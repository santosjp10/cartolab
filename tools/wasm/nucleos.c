/* CartoLab — núcleos de classificação em WebAssembly (sem biblioteca C).
   Compilar (na raiz do repositório): python3 tools/wasm/compilar.py
   Todas as funções recebem ponteiros para a memória linear, preenchida pelo JavaScript.
   F: n pixels × d bandas (float32); M: máscara (uint8, 1 = válido); saídas: códigos (int32; 0 = sem dado,
   K+1 = não classificado) e confiança (float32). */
typedef unsigned char u8;
/* o compilador troca laços de zerar por memset/memcpy: versões mínimas, já que não há biblioteca C */
__attribute__((no_builtin)) void *memset(void *s, int c, unsigned long n) { volatile u8 *p = s; while (n--) *p++ = (u8)c; return s; }
__attribute__((no_builtin)) void *memcpy(void *d, const void *s, unsigned long n) { volatile u8 *a = d; const u8 *b = s; while (n--) *a++ = *b++; return d; }

static double ex(double x) { /* exp(x) para x ≤ 0, erro relativo < 1e-12 */
  if (x < -700) return 0; double k = __builtin_floor(x * 1.4426950408889634 + 0.5), r = x - k * 0.6931471805599453;
  double p = 1 + r * (1 + r * (0.5 + r * (1.0 / 6 + r * (1.0 / 24 + r * (1.0 / 120 + r * (1.0 / 720 + r * (1.0 / 5040 + r * (1.0 / 40320 + r * (1.0 / 362880 + r / 3628800)))))))));
  long long e = (long long)k + 1023; if (e <= 0) return 0; union { double d; long long i; } u; u.i = e << 52; return p * u.d;
}

/* arco tangente (aproximação racional do Cephes) e arco-cosseno = 2·atan(√((1−x)/(1+x))) */
static double atn(double x) { int neg = x < 0; if (neg) x = -x; double y, z; int fl = 0;
  if (x > 2.414213562373095) { y = 1.5707963267948966; fl = 1; x = -1.0 / x; } else if (x > 0.66) { y = 0.7853981633974483; fl = 2; x = (x - 1.0) / (x + 1.0); } else y = 0;
  z = x * x; double P = (((-8.750608600031904122785E-1 * z - 1.615753718733365076637E1) * z - 7.500855792314704667340E1) * z - 1.228866684490136173410E2) * z - 6.485021904942025371773E1;
  double Q = ((((z + 2.485846490142306297962E1) * z + 1.650270098316988542046E2) * z + 4.328810604912902668951E2) * z + 4.853903996359136964868E2) * z + 1.945506571482613964425E2;
  z = x * (z * P / Q) + x; if (fl == 2) z += 0.5 * 6.123233995736765886130E-17; else if (fl == 1) z += 6.123233995736765886130E-17; y += z; return neg ? -y : y; }
static double acs(double x) { if (x >= 1) return 0; if (x <= -1) return 3.141592653589793; return 2 * atn(__builtin_sqrt((1 - x) / (1 + x))); }
__attribute__((export_name("acs_t"))) double acs_t(double x) { return acs(x); }

/* MaxVer (inv por classe, c_k = −½ ln|Σ_k| + ln a priori) ou Mahalanobis (shared = 1: uma só inversa).
   e_k = −½ D²_k + c_k; vence o maior e_k; confiança = 1 / Σ exp(e_k − e_vencedor).
   thr > 0: rejeita quando D² da classe vencedora > thr. */
__attribute__((export_name("gauss")))
void gauss(const float *F, const u8 *M, int n, int d, int K, const double *mu, const double *inv, int shared,
           const double *c, double thr, int *codes, float *conf, double *tmp) {
  double *dx = tmp, *e = tmp + d, *D2 = tmp + d + K;
  for (int i = 0; i < n; i++) {
    if (!M[i]) { codes[i] = 0; conf[i] = __builtin_nanf(""); continue; }
    const float *x = F + (long)i * d; int b = 0;
    for (int k = 0; k < K; k++) {
      const double *m = mu + k * d, *I = inv + (shared ? 0 : (long)k * d * d); double s = 0;
      for (int a = 0; a < d; a++) dx[a] = x[a] - m[a];
      for (int a = 0; a < d; a++) { const double *Ia = I + a * d; double t = 0; for (int q = 0; q < d; q++) t += Ia[q] * dx[q]; s += dx[a] * t; }
      D2[k] = s; e[k] = -0.5 * s + c[k]; if (e[k] > e[b]) b = k;
    }
    if (thr > 0 && D2[b] > thr) { codes[i] = K + 1; conf[i] = __builtin_nanf(""); continue; }
    double t = 0; for (int k = 0; k < K; k++) t += ex(e[k] - e[b]); codes[i] = b + 1; conf[i] = (float)(1.0 / t);
  }
}

/* Distância mínima euclidiana; thr > 0: rejeita quando Σ (x−μ)²/σ² da classe vencedora > thr.
   Confiança = margem relativa entre as duas menores distâncias (como no JavaScript). */
__attribute__((export_name("mindist")))
void mindist(const float *F, const u8 *M, int n, int d, int K, const double *mu, const double *vr, double thr, int *codes, float *conf) {
  for (int i = 0; i < n; i++) {
    if (!M[i]) { codes[i] = 0; conf[i] = __builtin_nanf(""); continue; }
    const float *x = F + (long)i * d; int b = 0; double bs = 1e300, s2 = 1e300, zb = 0;
    for (int k = 0; k < K; k++) { double s = 0, z = 0; const double *m = mu + k * d, *v = vr + k * d;
      for (int a = 0; a < d; a++) { double t = x[a] - m[a]; s += t * t; z += t * t / v[a]; }
      if (s < bs || (s == bs && 0)) { s2 = bs; bs = s; b = k; zb = z; } else if (s < s2) s2 = s; }
    if (thr > 0 && zb > thr) { codes[i] = K + 1; conf[i] = __builtin_nanf(""); continue; }
    codes[i] = b + 1; double sb = -bs, so = -s2; double c = K > 1 ? (sb - so) / ((sb < 0 ? -sb : sb) + (so < 0 ? -so : so) + 1e-9) : 1; conf[i] = (float)(c < 0 ? 0 : c > 1 ? 1 : c);
  }
}

/* SAM: maior cosseno entre o pixel e a média de cada classe; rejeita quando o cosseno vencedor < cmin (cmin > −1). */
__attribute__((export_name("sam")))
void sam(const float *F, const u8 *M, int n, int d, int K, const double *mu, const double *nm, double cmin, int *codes, float *conf) {
  for (int i = 0; i < n; i++) {
    if (!M[i]) { codes[i] = 0; conf[i] = __builtin_nanf(""); continue; }
    const float *x = F + (long)i * d; double nx = 0; for (int a = 0; a < d; a++) nx += (double)x[a] * x[a]; nx = __builtin_sqrt(nx); if (nx == 0) nx = 1e-12;
    int b = 0; double bc = -2, c2 = -2;
    for (int k = 0; k < K; k++) { const double *m = mu + k * d; double s = 0; for (int a = 0; a < d; a++) s += x[a] * m[a]; double cs = s / (nx * nm[k]); if (cs > 1) cs = 1; if (cs < -1) cs = -1; if (cs > bc) { c2 = bc; bc = cs; b = k; } else if (cs > c2) c2 = cs; }
    if (cmin > -1 && bc < cmin) { codes[i] = K + 1; conf[i] = __builtin_nanf(""); continue; }
    /* confiança como no JavaScript: margem relativa entre os dois menores ângulos */
    double ab = -acs(bc), a2 = K > 1 ? -acs(c2) : 0; codes[i] = b + 1;
    double cf = K > 1 ? (ab - a2) / ((ab < 0 ? -ab : ab) + (a2 < 0 ? -a2 : a2) + 1e-9) : 1; conf[i] = (float)(cf < 0 ? 0 : cf > 1 ? 1 : cf);
  }
}

/* Random Forest: árvores achatadas. Para cada árvore t, nós em [off[t], off[t+1]); feat < 0 = folha.
   leaf: K probabilidades por nó (float32). Soma as probabilidades; confiança = soma da vencedora / T. */
__attribute__((export_name("rf")))
void rf(const float *F, const u8 *M, int n, int d, int K, int T, const int *off, const int *feat, const double *thr,
        const int *left, const int *right, const float *leaf, int *codes, float *conf, double *acc) {
  for (int i = 0; i < n; i++) {
    if (!M[i]) { codes[i] = 0; conf[i] = __builtin_nanf(""); continue; }
    const float *x = F + (long)i * d; for (int k = 0; k < K; k++) acc[k] = 0;
    for (int t = 0; t < T; t++) { int o = off[t], nd = 0; while (feat[o + nd] >= 0) nd = x[feat[o + nd]] <= thr[o + nd] ? left[o + nd] : right[o + nd];
      const float *L = leaf + (long)(o + nd) * K; for (int k = 0; k < K; k++) acc[k] += L[k]; }
    int b = 0; for (int k = 1; k < K; k++) if (acc[k] > acc[b]) b = k; codes[i] = b + 1; conf[i] = (float)(acc[b] / T);
  }
}

/* Gradient boosting (v4.0): R árvores achatadas (raízes em roots[], a árvore q soma na classe q % K); feat < 0 = folha.
   Escore = base + soma das folhas; confiança = probabilidade softmax da vencedora. */
__attribute__((export_name("gbt")))
void gbt(const float *F, const u8 *M, int n, int d, int K, int R, const int *roots, const int *feat, const double *thr,
         const int *left, const int *right, const double *val, const double *base, int *codes, float *conf, double *acc) {
  for (int i = 0; i < n; i++) {
    if (!M[i]) { codes[i] = 0; conf[i] = __builtin_nanf(""); continue; }
    const float *x = F + (long)i * d; for (int k = 0; k < K; k++) acc[k] = base[k];
    for (int q = 0; q < R; q++) { int nd = roots[q]; while (feat[nd] >= 0) nd = x[feat[nd]] <= thr[nd] ? left[nd] : right[nd]; acc[q % K] += val[nd]; }
    int b = 0; for (int k = 1; k < K; k++) if (acc[k] > acc[b]) b = k; double s = 0; for (int k = 0; k < K; k++) s += ex(acc[k] - acc[b]);
    codes[i] = b + 1; conf[i] = (float)(1.0 / s);
  }
}

/* Rede MLP (v4.0): L camadas de tamanhos sz[0..L]; pesos W (linha = entrada) e vieses B concatenados; ReLU nas ocultas.
   buf: 2 × max(sz) doubles. Confiança = probabilidade softmax da vencedora. */
__attribute__((export_name("mlp")))
void mlp(const float *F, const u8 *M, int n, int d, int K, int L, const int *sz, const double *W, const double *B,
         const double *mu, const double *sd, int *codes, float *conf, double *buf, int mx) {
  for (int i = 0; i < n; i++) {
    if (!M[i]) { codes[i] = 0; conf[i] = __builtin_nanf(""); continue; }
    double *I = buf, *O = buf + mx; const float *x = F + (long)i * d;
    for (int a = 0; a < d; a++) I[a] = (x[a] - mu[a]) / sd[a];
    long ow = 0, ob = 0;
    for (int l = 0; l < L; l++) { int a = sz[l], b = sz[l + 1];
      for (int j = 0; j < b; j++) { double s = B[ob + j]; for (int q = 0; q < a; q++) s += I[q] * W[ow + (long)q * b + j]; O[j] = (l < L - 1) ? (s > 0 ? s : 0) : s; }
      ow += (long)a * b; ob += b; double *t = I; I = O; O = t; }
    int bk = 0; for (int k = 1; k < K; k++) if (I[k] > I[bk]) bk = k; double s = 0; for (int k = 0; k < K; k++) s += ex(I[k] - I[bk]);
    codes[i] = bk + 1; conf[i] = (float)(1.0 / s);
  }
}
