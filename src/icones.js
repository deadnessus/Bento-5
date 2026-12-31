// Os desenhos dos itens das caixas secretas, em SVG (48 x 48), para o botão de item.
const T = 'stroke="#15120a" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"', svg = (d) => `<svg viewBox="0 0 48 48" aria-hidden="true">${d}</svg>`;
export const ICONES = {
  '': svg('<rect x="7" y="7" width="34" height="34" rx="9" fill="none" stroke="currentColor" stroke-width="3" stroke-dasharray="7 6"/>'),
  foguete: svg(`<path d="M12 36C6 37 4 43 4 44C5 44 11 42 12 36Z" fill="#ffc21a" ${T}/><path d="M17 23L8 25L13 32M25 31L23 40L16 35" fill="#ff8a1c" ${T}/><path d="M14 34C14 21 25 8 42 6C40 23 27 34 14 34Z" fill="#ff3b47" ${T}/><circle cx="29" cy="19" r="4.4" fill="#bfeaff" ${T}/>`),
  tiros: svg(`<path d="M5 12H25L33 16L25 20H5Z" fill="#ffc21a" ${T}/><path d="M13 20.5H33L41 24.5L33 28.5H13Z" fill="#ff8a1c" ${T}/><path d="M5 29H25L33 33L25 37H5Z" fill="#ffc21a" ${T}/>`),
  bomba: svg(`<path d="M31 15C33 9 38 11 38 6" fill="none" stroke="#f3f7f1" stroke-width="3" stroke-linecap="round"/><path d="M38 2V6M42 4L39 7M34 3L37 6" stroke="#ffc21a" stroke-width="2.6" stroke-linecap="round"/><circle cx="22" cy="28" r="15" fill="#39414f" stroke="#f3f7f1" stroke-width="2.4"/><path d="M12 25A11 11 0 0 1 20 17" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".7"/>`),
  oleo: svg('<path d="M24 5C31 15 37 22 37 30A13 13 0 0 1 11 30C11 22 17 15 24 5Z" fill="#262b36" stroke="#f3f7f1" stroke-width="2.6" stroke-linejoin="round"/><path d="M17 31A7.5 7.5 0 0 0 23 37.5" fill="none" stroke="#a77bff" stroke-width="3.2" stroke-linecap="round"/><path d="M31 25A9 9 0 0 1 32 31" fill="none" stroke="#5fe08a" stroke-width="3" stroke-linecap="round"/>'),
  escudo: svg(`<path d="M24 4L41 10V23C41 34 33 41 24 45C15 41 7 34 7 23V10Z" fill="#2f9bff" ${T}/><path d="M24 9L36 13.4V23C36 31 31 36 24 39.6Z" fill="#8fd6ff"/>`),
  turbo: svg(`<path d="M24 3C27 12 38 17 38 30A14 14 0 0 1 10 30C10 23 14 20 16 14C19 17 20 19 20 22C24 17 25 10 24 3Z" fill="#35c8ff" ${T}/><path d="M24 23C26 28 31 30 31 35A7 7 0 0 1 17 35C17 31 20 30 21 27C22 28 23 29 23 30C24 28 24.600 26 24 23Z" fill="#f3f7f1"/>`),
};
