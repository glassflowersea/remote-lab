def greet(name: str = "remote-lab") -> str:
    return f"hello from {name}"


if __name__ == "__main__":
    print(greet())