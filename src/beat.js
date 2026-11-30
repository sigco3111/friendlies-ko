// A clock that keeps going when the page is out of sight (a worker's does; the page's own is slowed to a crawl,
// and its drawing stops). main.js plays a match for other people by it while nobody here can see it.
setInterval(() => postMessage(0), 16);
