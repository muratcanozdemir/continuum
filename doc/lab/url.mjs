// The settings of a page in its address, so that a link can open a lab as it
// was: only what differs from how the page starts is written.

/** The controls with a name, and so a value to keep. */
const named = (form) => [...form.elements].filter((element) => element.name);

/**
 * Whether a control can take the text. A select only takes what it offers, and a
 * number box only what is within its limits: it would keep a value past them.
 */
function accepts(element, text) {
  // There is no drawing to go with the choice of it.
  if (text === 'drawn') return false;
  if (element.options) return [...element.options].some((option) => option.value === text);
  const number = Number(text);
  if (text.trim() === '' || !Number.isFinite(number)) return false;
  // A slider brings a value within its limits by itself.
  if (element.type !== 'number') return true;
  return !(element.min !== '' && number < Number(element.min)) && !(element.max !== '' && number > Number(element.max));
}

/**
 * Call once the page has set its controls to how it starts. Returns
 * restore(), which sets them from the address, and remember(), which writes it.
 */
export function keepInAddress(form) {
  const initial = new Map(named(form).map((element) => [element.name, element.value]));
  let again;

  function write() {
    const changed = new URLSearchParams();
    for (const element of named(form)) {
      // A drawing is not kept, so neither is the choice of it.
      if (element.value !== initial.get(element.name) && element.value !== 'drawn') changed.set(element.name, element.value);
    }
    const hash = changed.toString();
    // Replaced, not pushed: going back leaves the lab, as before.
    try {
      history.replaceState(null, '', hash ? `#${hash}` : location.pathname + location.search);
    } catch {
      // Some browsers throw when asked too often, as a dragged slider does.
    }
    // Others just do nothing. Either way, try again once things are quieter.
    if (location.hash.slice(1) !== hash) again = setTimeout(write, 1000);
  }

  return {
    restore() {
      clearTimeout(again);
      const wanted = new URLSearchParams(location.hash.slice(1));
      for (const element of named(form)) {
        const text = wanted.get(element.name);
        element.value = text !== null && accepts(element, text) ? text : initial.get(element.name);
      }
    },
    remember() {
      clearTimeout(again);
      write();
    },
  };
}
