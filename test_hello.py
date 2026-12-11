from hello import greet


def test_greet_default():
    assert greet() == "hello from remote-lab"


def test_greet_custom():
    assert greet("CI") == "hello from CI"