// The way from one lab to the list of them and to its neighbours.

import { FAMILIES } from './catalogue.mjs';

const labs = FAMILIES.flatMap((family) => family.labs);
const here = location.pathname.split('/').at(-2);
const at = labs.findIndex(([slug]) => slug === here);

const link = (href, text, rel = '') => Object.assign(document.createElement('a'), { href, textContent: text, rel });

const nav = document.createElement('nav');
nav.setAttribute('aria-label', 'Labs');
if (at > 0) nav.append(link(`../${labs[at - 1][0]}/index.html`, `← ${labs[at - 1][1]}`, 'prev'));
nav.append(link('../index.html', 'All labs'));
if (at >= 0 && at < labs.length - 1) nav.append(link(`../${labs[at + 1][0]}/index.html`, `${labs[at + 1][1]} →`, 'next'));
document.querySelector('header').prepend(nav);
