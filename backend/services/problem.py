class Problem(Exception):
    """Something the visitor should read. The message is shown on the page."""

    def __init__(self, message: str, status: int):
        super().__init__(message)
        self.message = message
        self.status = status
