const art=[
 '<path d="M12 1v22M2.5 6.5l19 11M2.5 17.5l19-11M9 3l3 3 3-3M9 21l3-3 3 3M3 10l4-.9-.9-4M18 19l-1-4 4-1M3 14l4 .9-1 4M18 5l-1 4 4 1"/>',
 '<path d="M12 7c-5-11-14 3-5 5-11 6 3 14 5 5 5 11 14-3 5-5 11-5-3-14-5-5Z"/><circle cx="12" cy="12" r="2"/>',
 '<circle cx="12" cy="12" r="5"/><path d="M12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/>',
 '<path d="M12 22v-6m0 2-6 1 1-3-5-4 4-1-1-5 5 3 2-7 3 7 4-3-1 5 4 1-5 4 1 3-6-1Z"/>'
]
export const icons=art.map(body=>'<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+body+'</svg>')
