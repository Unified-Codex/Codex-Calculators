"""Network and validation helpers shared by scheduled catalog builds."""
from http.client import IncompleteRead
from time import sleep
from urllib.request import urlopen


def download(request, timeout, limit=40_000_000):
    for attempt in range(3):
        try:
            with urlopen(request, timeout=timeout) as response:
                data = response.read(limit + 1)
                if len(data) > limit:
                    raise ValueError('Unexpectedly large response')
                if response.headers.get('Content-Length') and len(data) != int(response.headers['Content-Length']):
                    raise OSError('Truncated response')
                if response.status != 200 or not data:
                    raise OSError('Empty or unsuccessful response')
                return data
        except (OSError, IncompleteRead):
            if attempt == 2:
                raise
            sleep(2 ** attempt)


def check_counts(before, after):
    if sum(after.values()) < sum(before.values()) * .93:
        raise ValueError('Catalog lost more than 7% of entries. Review upstream data before publishing.')
    for group, size in before.items():
        if after.get(group, 0) < size * .90:
            raise ValueError(f'{group} lost more than 10% of entries. Review before publishing.')
