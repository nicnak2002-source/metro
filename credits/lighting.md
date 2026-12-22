# Lighting, sky and image pipeline
No third-party assets or code. `post.js`, `sky.js` and `gfx_*.js` were written for this project; the sky, clouds, noise and light rigs are computed at run time.
Published methods implemented from their descriptions: Rayleigh and Mie coefficients as in Bruneton and Hillaire (2020), GTAO (Jimenez et al. 2016), specular anti-aliasing (Tokuyoshi and Kaplanyan 2019), tone curve (Uchimura 2017) with AgX-style primaries as in three.js (MIT), percentage-closer soft shadows (Fernando 2005).
