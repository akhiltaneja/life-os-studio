// Small raster copies of first-party public project artwork. No remote requests are needed at render time.
const art = {
  // https://sweepmytv.com/assets/sweep.svg
  sweep:
    'iVBORw0KGgoAAAANSUhEUgAAADAAAAAwBAMAAAClLOS0AAAAMFBMVEVMaXHE2Oa+1OO2z97A1uTK3enT4+62zt8bLjuqxtje7PRRY3E4TFmFmaaitsNtgY/KirwCAAAABHRSTlMAfifTKOMSywAAAAlwSFlzAAALEwAACxMBAJqcGAAAAgxJREFUOI19lL2KFEEQx+v2Cc4DE6M9FAND2RdQa+jA8xKnOfAj7A42vqMY7sDQlp3z0A3WfoER1vRuWTAw0xUEE4N7gEV230DRQKqqZ6cFscL/j99U9cc0wH+rdyWrfpfvDqdcjeey5U6bb0k8HQ69985Za7fTdx5pngRr7UP92k0Vpr5hwVlb2tsCksC5F6HAe1mHhnMnLcoSucutrnMSCsS7AHAtdeByDEpEvAMAvIa3v95v6sMSkZv0+Ps/QlZniIh96f0uz0M4R2MUrOrvXYf9xSkibQuYv9jktsDVCMkoWHzs1oC4V6NJRpi1a9hfIt4PhhQMGahw+ZIBKWgaMVh4EHIw9WHWCuFbBjyDJJxiB5rGh5lzj8+TcHjcAjHsqj56KoJpgWfg7F74pAIxqFpg7cGiVsEcB6pacGGtPQkqEBsxAwe8eWgMg5gZZflsKQKDSW4UfD7GEJ2EKgpwbv6cbwYXEdGbOlZq2MvRkZXcEFG1OItiOGefhFF3GRbhswLPA+VHXq+Twbs3z/KfUYGc9KYDURU7UOpMktNkwqAPvXRbf3+R+qpC7AMUcr1N2yIKGQPAVRE2hgqvAOCGXO+2gwrr1/zjlLJLJDNpzkMBwIDzQ97XNFFccwuA6+22UlUlQX/O3kDPgSpSIY7T47CVhL87yJMx0JE0H2+eDIDebvfG7GSPzL/qD0dYumCkEXbFAAAAAElFTkSuQmCC',
  // https://www.loggr.trade/favicon.svg
  loggr:
    'iVBORw0KGgoAAAANSUhEUgAAADAAAAAwBAMAAAClLOS0AAAAMFBMVEUKCgr1tkLEkjbSnDrvskASEAzkqT4dGA5JOBiieS4qIRFcRh2VbyuZcixsUiFpUCH+0vTSAAAACXBIWXMAAAsTAAALEwEAmpwYAAAA3klEQVQ4jWNgGORgUoqb5itsEoIgoI1LQtACVTAWLiF4FVmcXREhIVSAJFEsiJAQNEeIsyoiSwgFwCV4BZElBA/AJRpRJSTgEoaoEsIwcW5BVAnBDVAJJnQJBajEQnQJKajEQ3QJeajERHQJSaiEIrqEEFQiEV1CDCrhiC4hQkgiEZdRirgsnwiRwAQPcUksxCXBhEuCG5cEAySisIBGhEtRo5ZXEAUcgEuwgrwoiCX5MBQjS5gjWcKOpEUIOYkyxCAkjqI6rBkmjpYNGBg2QcSxZJz1oKz2C7tHBw0AAMsFLWfc+YT/AAAAAElFTkSuQmCC',
  // https://akhiltaneja.com/favicon.svg
  portfolio:
    'iVBORw0KGgoAAAANSUhEUgAAADAAAAAwBAMAAAClLOS0AAAAMFBMVEVMaXERGhcPFhQQFhQSFxIPFhQPFhQQGRIQFxWhzbkkMCyTvKqCppZnhXg2R0BNY1pXvMTSAAAACHRSTlMA9shsGk2cHnEtCsoAAAAJcEhZcwAACxMAAAsTAQCanBgAAAD+SURBVDiNvdS9awJBEAXwAUV7IXCWksZSUln6L9iltLS0TLuayCB+1E9PbA+UWBux9xp7E8FW0tiKVViTQm7fNgqZ8v24m4G7GRGR7FNBryr32JBLpeuaqPavVJO56oPNU26uWhKRZwZvIumAgalIhuWqNXnh8CplDi0pcmj6IeBghOeq/wsmoGB2wCoiMAWADwIxRkDoQh9h1AdcMMdP+1REx50vKMy/AAYzOxWBzgKr85ZAD2PevIuhKmvexUQHwEGXy+SrsI8tYOQ0B2KcHLDjbvJYu6Dv33d/2oDn5oZ/t8yh5V8c76p5l9O7zv4D4D0Z7MhU/s5P8izZ/AfJ5kyY/eGi+wAAAABJRU5ErkJggg==',
  // https://phantomforgestudios.com/brand/phantom-forge-wordmark.png
  forge:
    'iVBORw0KGgoAAAANSUhEUgAAADAAAAAwBAMAAAClLOS0AAAAMFBMVEVMaXFuOh1UKxa3j2d0MBGab0suEAZ3PB/AbS2YUCF5UTWmViXluIhbJxHmwpDek0JGXRHeAAAAEHRSTlMA/Pv6afz9LPv496dIpvz+/O4HVAAAAAlwSFlzAAALEgAACxIB0t1+/AAAASdJREFUOI1jYBgFQwWcOQChWXZvZ99dgBD3WvUOwnNxnOF+o+XMGQeIOG+aaZ4BAwMDj3tBreSP/nfvHkM1lXs9TbYtd6+V6NxoqSg5LS5Nq+YAz5kzxxkYuI0mG1ktlUsNDg6OSw77F7o02NhY8ekFBgZeKyNTo+A8q+TFqcbGge+FxYxDjZJMHUA60oyigheZpq6PNIwKm5ksFmoVqBxVwMBQ2pbVFprZmJmh8WNWVltHYqeEaOjM7uMMDP69N5WEkgQVBRUDBRUFO4SUEpUaNXd8Z2DYW+BSMmOSkpKQoOAiKUUlJc1Od28VBhcGlgsgT2+5lCQkKDhJUFDpyu7tDAzlDOwMLNAAcPFNkmhUuuKCJczc5D+mYw1MXxeX61SMm1FAHwAAiKtYgCscstEAAAAASUVORK5CYII=',
  // https://phantomforgestudios.com/guides/cinder-run/logo.webp
  cinder:
    'iVBORw0KGgoAAAANSUhEUgAAADAAAAAwBAMAAAClLOS0AAAAMFBMVEVMaXFyPxdpSCZHLROEYzE7HQosHQ1TIgpGg29XclE2l422VxqYNRLubxLkOgu9KgrbQXd7AAAAC3RSTlMA+beA3ao1/J2/au5s9lQAAAAJcEhZcwAAA+gAAAPoAbV7UmsAAAFYSURBVDiNY2AYBYMVMCeg8tPSGBgSGJiVjE2ck5USGOCyxnt3GxsrKSkbGakahRqLuASABA0YGBhy7952UlICySgpKZl5rGgCcZwYGBhsr9/eK3v74t17snf33t0W1bmkw8tryZIEBjbd7bf31t6+vldOdrfs7sdRjUs6pCqWLGJgSNHbvv1s3d3r++Rk99TtfhrVsqRTqmJlUwID277n5fvk3j3cd+7c+7p3n7VWLe/wkuhoSWBg8Pu48Vz9vufn5eV+1/8TiJg1faZE5YxGBgYG/e/vz9Wf+35eXv6g/PljETPbZ0pUarYyMDDEffxzXv709zPnZc7InDkcqdI4Y0aRyiQGBgbdPwf3nN648cxBmTO7Nx70nDjTc6KIo0sCA0P67uOhoYKCokGOgoKC4oKCW8SDQ0NDGRgY2EwNGNiM01IVnUKcgpTMkoPNMEKXCS10R8FQAABWvn8R4KBnjgAAAABJRU5ErkJggg==',
  // https://phantomforgestudios.com/guides/pantry-panic/logo.webp
  pantry:
    'iVBORw0KGgoAAAANSUhEUgAAADAAAAAwBAMAAAClLOS0AAAAMFBMVEVMaXFzUTGNbUU3Kx25q4dAOixBMCD5QCU5FAT80kJqJRC9iDekJxX42nTisz/TOSMN/2gyAAAAB3RSTlMA/vOJiU+9yez9+QAAAAlwSFlzAAAD6AAAA+gBtXtSawAAAY1JREFUOI3tzz9Iw0AYBfD4J84GsWqhFQ8HpYvSTRcpcVfUxU2ELro4fXIEglOCrRSdegQKrUNjUcROiTUFQUgphcwSruDWQyt00qGgqM3prqNvvB/c+54g/OePsr4kynJCTiBZXv7xPIhiCMUKfqpMKSqjKXmpB32UNo9ogUR8StvU96PTHHwaoYg4x47hVP1mu9yDoUiWOeyKkOxEy44Z983THgxc5HK2/ZAj2dkWIy12PBq0R8mTTU4M9gnj9tVcADuGyZ4NYyI7azHbYiF+72JOJ4XHSsqKWuysRfhPwnxFL+lfKaXN6jfMSGEdXaduUtfIPOgcSsGOgTGAMCgaaBjqAA24C8AFwKBq4GLwAC4h2CEWlaKigvbBrnKegaBEnFRfVAUyn7Cva8pwUL4L4KlwqXwA1jXMBy5AVwPw8AuGInTTtysBbIKpKe4bLmLIgOp2+I5VKGVez+u1dK2he113j0NfoxDOS18xD9J5Dv1SKJlMxuNr8fjGVkga4SBu8zsEQVjj3f/5Zd4BVJ+3I/QPYrQAAAAASUVORK5CYII=',
  // https://phantomforgestudios.com/games/emberfall.png
  ember:
    'iVBORw0KGgoAAAANSUhEUgAAADAAAAAwBAMAAAClLOS0AAAAMFBMVEUcDggoEgo2Gg9FIxUNBwVBGAlZKxVSHAkqGxZrOBhsJAqKNBU0LCq+QxBOQj3qeglXvyDDAAAACXBIWXMAAAsSAAALEgHS3X78AAAEBUlEQVQ4jT2T32tbZRzGnzd9y4Ir8r6nJ1uYXuR9j2myKdKe15wuzovMHWEXIkuyQ0ZRcB54Y7ohpjULbR3kR5GDlCGOpma7GqOdS7xRaGdzGJRRMBell44xyi68lf0HA2kVn8vPA194vg8PmkFg2bKolLIFzdFxZct0dDe3g2g0aEtpqaJKAEBb+fPt5s7FXcSDeFvaKqOmAAKMOH5luBxc3EUQD9rq8BAjjANR5/b7k8OxsV3IoKWUVmoSnDMAVrclVoK9HbSDlvK19gkXBiMM0eyl5ZXhfgOtdGAppztleMJIGJyBVOOv/31rB/F00FJOJ2LZQnJZ4JApkJf7Q7RkuuX4V42Yl/RkcVqwE+8F3z/bW0FbSqkUL6hCKiNlMs95nXz39GMKw0pL66yhtJ3KJD2vYMiTHgn2G4imZcuasqzKarHmTXtzBWGZM/GXQxgyHViGbTnar8vpcq3OSO34L2cJ2kpKe8K2ldPJpBxdrwGjr/2+nMOEVko6vrJUd9XR23qSsGPJPz0PE/4hVEppfbuyfXeLA7Hq4xevcMLp+EdYb3T6YfgbMZgs3XzxCjyifUer7PZsfxCG27aI1eq9/sEBlF3pdjvdSrg26Ie9Xm/QG/TCMAyxdr/80K/oTvbOZsEzeEnkx5/A/KCB8mpZr+rFrYU7c+9EEue7JlVjy2NTtzC9VvZnKrOdhc7P+wE/FlZHShuwln7C9I3pG9mFWWdBV7+aYqfC9dGbm4iFVZTWyr6eXxxZL+e/zZClgwdsZpORpXtYXV+7tFirn57Tl/u/nj/3vGZ685R4VayV78zfv/GgUi9ffuNyjuRN03Vd6rrwYg/nltZrXqr+FmjOpS7NwaV7DbhK0mMJ4MOODJK4YJvk7JPJsakV/NDtZrOVCv9If7oXMa3epcjesKFmvsDnle65u9nT7IK+8nKHpw5q/NZfJBl+jbc62nF0ll3QhetV48zBA178Q5D+PVBiAhwsokdv34ukBjVzYZZFSl+CjCc4F4xFenj8DWK1hHn8qUsphaEY55yzyCyNUeRAzfOJoxxCSM6JYKOLFC5c1zVz1KUXGxBESsE5MxZH/En6yZBSR5n0+gpkM65sKRhfLBZlVEV3IkqJN5PvQqYDaWUE+DV5tzB+5mHDOL0lxpd+hCWlmNgSMEIZXrU+e4TC2wNjtF8F4w3r2rMrTdKXG4LPPGLGqXUDM5twQSMZm3E+GC0IeBsNVpJ5np8DkHMBkNRzcJMxApMImNTF4VIPR3lykAA44bwQyxt5BuRAjJYSDAbnzbgsKlkqy6QwAMK5ZTXjLSntoGU7HVtKAc4BcBFhnDUZOIhhHaZt/msQjAvm5qh7pKPeXdfF4SMNDvof/1//AE/lQAL7BdW9AAAAAElFTkSuQmCC',
  // https://phantomforgestudios.com/games/sunken-dominion-keyart.png
  sunken:
    'iVBORw0KGgoAAAANSUhEUgAAADAAAAAwBAMAAAClLOS0AAAAMFBMVEX7p2T8xGT4jWm8bVngd2iOWlBXPFB/Q4BGc5dFn7GKfH89PHPDmn2OqqG8XpUq1NRCMgJwAAAACXBIWXMAAAsSAAALEgHS3X78AAADs0lEQVQ4jWWOQUzbZhTHX7Iedugh2c6TLIvTtMPE57CJRRziT9uF7eJ9DgXUC7IDTdUdtsYJkaJJUxKbbONUYRcoB0QgWbMepsSApbWrU6kgZ2rVVS1RTQ9FuGVSjltBQt9k00mw/U9Pv5/e/z0Q7tw3vt2hlB71mKH8LKX0+G1j5jwPwm+q8eEWpfTvAjOUv00pXXhrUXUQCOfVbvw9Suk14fOi+NUxPXxo1/TOMnx5V7Xj6BZ9/hf5uCjePqZHcbthdFaA69Prq2qZPn8tISLPHi2tVabr2oNt4IafFrOGbtx6nXqRtGavaZpRqhkP3gcBbxU3Orp2gf7a6+WNq4bmzm8YD3ggnFHVOvohOZAuemNNcUlb0DeNuzyQ0QVxtkOpmGoVPMvaOKbP9E2jzYO0tlDNuYe1vGL2PMsc6S65TybddgyErevVlNsdkyyl5+Uvx8TGbubS/T+SEN/u1qWCJ6GUL4QBOaXIM7VlAje3XbeVVmSS9LyCIqcrljXpdlbWoGG77lOrOSoV9j+duLKfXiHWYsfprEHj0Y7bOaw0f/eaAxNje/ui/MP2oOM40HANx2ssD32m/iJKn5R70shRthwHHmpuN6nNDFzMViYIGdgoZGR9Ub/c5qHuPs4uzolXcjIZvyem5/KT3e93mr5oVHOu+pOZk6ULRbFVzlvusx2pzQPqVHPVTbH1qiSPNVvWjXyrcVOXnBhww9UNtSLJhXn5UlWeetIi6ztzkmMDx1RNt5uxzFeyJMo3/rTS6+XMRBsBit+TU4pVMV+2munJXWvdMjPyuO2LbdHMayXroCTJU56VVk1L7joxQPijlQltXjZflog45Vny5DfVkbojwDg3uJrMFitKrkTIVC8jJQtJTXAQINtZFRVV9bSMQHI/Hqg/e8npF5wNiHPsmKwo2euKEJueK/S8q6N2HMUAobiDkqaiPfoaIVIrKyYZspFAgEPxeDvW7e4itPcFGqzpc2j4zrtEAB5zqP9cDyGEMebRUG+PZR30eAVQTOARg89kqVivg4AIQhze80HfCefV7wbrkFxG/RzGmGVZNsGyiQTGeISrI1AI4hj2De4Lhg+GkS+Ecxx7NkwfTmAg+J2g5kww5gGxYYYFAGCAOakMBALUH2Z8/m/Cvu/jEeBEIlg47cIsxsAGOBINRaPRSOSNYlkWWAYgFAqFooGKhk52WAB/wccnCUWiJ2UADHOK+3VBIctCOGg6Y0IAYQb8X0/hQAU/MP/j0eCMfzzyXxGBKPwDhOXTLUjMOxUAAAAASUVORK5CYII=',
};

const brands = {
  'life-os': 'studio',
  'life-os-studio': 'studio',
  sweepmytv: 'sweep',
  'loggr-trade': 'loggr',
  'akhil-taneja-personal-website': 'portfolio',
  'phantom-forge-studios': 'forge',
  'cinder-run': 'cinder',
  'pantry-panic': 'pantry',
  'emberfall-siege-of-drakes': 'ember',
  'sunken-dominion': 'sunken',
};
const domains = {
  'life-os-studio.vercel.app': 'studio',
  'sweepmytv.com': 'sweep',
  'www.loggr.trade': 'loggr',
  'akhiltaneja.com': 'portfolio',
  'phantomforgestudios.com': 'forge',
};

export function projectArt(project) {
  if (project.icon !== 'folder' || !project.legacy) return null;
  const id = String(project.legacy.id || project.id || '');
  const name = String(project.name || '').trim();
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  let brand = Object.hasOwn(brands, slug) ? brands[slug] : null;
  for (const ref of Array.isArray(project.legacy.references) ? project.legacy.references : []) {
    try {
      const url = new URL(ref?.url);
      if (!brand && url.protocol === 'https:' && Object.hasOwn(domains, url.hostname)) brand = domains[url.hostname];
    } catch {
      // Older projects can have non-URL references.
    }
  }
  if (brand === 'studio') return { src: '/favicon.svg' };
  if (brand && Object.hasOwn(art, brand)) return { src: 'data:image/png;base64,' + art[brand] };
  const words = name.match(/[\p{L}\p{N}]+/gu) || [];
  const initials = (
    words.length > 1
      ? words
          .slice(0, 2)
          .map(w => Array.from(w)[0])
          .join('')
      : Array.from(words[0] || 'P')
          .slice(0, 2)
          .join('')
  ).toUpperCase();
  let hash = 0;
  for (const c of id + name) hash = (Math.imul(hash, 31) + c.codePointAt(0)) >>> 0;
  return { initials, color: `hsl(${hash % 360} 52% 48%)` };
}
