"""Turns Oregon's vacancy spreadsheet into the JSON file the site reads."""


class PipelineError(Exception):
    """The new data can't be trusted, so nothing gets saved."""
