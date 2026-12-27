# Прочие
Эти возможности важны для языка; о некоторых из них расскажем здесь.

### Функция
```cs
void func myFunc() {}
```

### Классы
Классы описываются с полями `wait`: значения таких полей запрашиваются при создании объекта и становятся параметрами конструктора. Если нужно дать значение по умолчанию или отменить запрос в наследнике, используется `unwait`.
```cs
class Cat {
    wait str name;

    void func meow() {
        print("meow!");
    }
}

Cat barsik = new Cat("barsik");
barsik.meow();
```
`wait` и `unwait` — основа F3OPL: конструктор собирается из полей по их порядку в объявлении; без-default поля идут первыми. `fieldop` позволяет перегрузить операторы для класса:
```cs
class Meter {
    wait int value;
    int fieldop + (int other) { return this.value + other; }
}
```
Владение задаётся модификаторами `stack` и `heap`; `heap` поле живёт в GC-куче и управляется сборщиком мусора.

### Enum и вложенные классы
Ветка 27.1 добавляет `enum` и вложенные классы:
```cs
enum Color { Red; Green; Blue = 3; }

class Outer {
    public enum Kind { A; B = 5; }
    public class Inner { wait public int value; }
}
