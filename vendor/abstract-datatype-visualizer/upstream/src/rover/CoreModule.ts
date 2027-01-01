// Online-IDE SystemModule subset for headless Java (GPL-3.0).
import { CodeFragment } from "../compiler/common/disassembler/CodeFragment.ts";
import { Program } from "../compiler/common/interpreter/Program";
import { Klass } from "../compiler/common/interpreter/StepFunction.ts";
import {
  JavaLibraryModule,
  LibraryKlassType,
} from "../compiler/java/module/libraries/JavaLibraryModule";
import { ArrayListClass } from "../compiler/java/runtime/system/collections/ArrayListClass.ts";
import { CollectionInterface } from "../compiler/java/runtime/system/collections/CollectionInterface.ts";
import { CollectionsClass } from "../compiler/java/runtime/system/collections/CollectionsClass.ts";
import { ComparableInterface } from "../compiler/java/runtime/system/collections/ComparableInterface.ts";
import { ComparatorInterface } from "../compiler/java/runtime/system/collections/ComparatorInterface.ts";
import { DequeInterface } from "../compiler/java/runtime/system/collections/DequeueInterface.ts";
import { EmptyStackExceptionClass } from "../compiler/java/runtime/system/collections/EmptyStackException.ts";
import { HashMapClass } from "../compiler/java/runtime/system/collections/HashMapClass.ts";
import { HashSetClass } from "../compiler/java/runtime/system/collections/HashSetClass.ts";
import { IterableInterface } from "../compiler/java/runtime/system/collections/IterableInterface.ts";
import { IteratorInterface } from "../compiler/java/runtime/system/collections/IteratorInterface.ts";
import { LinkedListClass } from "../compiler/java/runtime/system/collections/LinkedListClass.ts";
import { ListInterface } from "../compiler/java/runtime/system/collections/ListInterface.ts";
import { MapInterface } from "../compiler/java/runtime/system/collections/MapInterface.ts";
import { QueueInterface } from "../compiler/java/runtime/system/collections/QueueInterface.ts";
import { SetInterface } from "../compiler/java/runtime/system/collections/SetInterface.ts";
import { StackClass } from "../compiler/java/runtime/system/collections/StackClass.ts";
import { VectorClass } from "../compiler/java/runtime/system/collections/VectorClass.ts";
import { BiConsumerInterface } from "../compiler/java/runtime/system/functional/BiConsumerInterface.ts";
import { ConsumerInterface } from "../compiler/java/runtime/system/functional/ConsumerInterface.ts";
import { FunctionInterface } from "../compiler/java/runtime/system/functional/FunctionInterface.ts";
import { ArithmeticExceptionClass } from "../compiler/java/runtime/system/javalang/ArithmeticExceptionClass.ts";
import { ClassCastExceptionClass } from "../compiler/java/runtime/system/javalang/ClassCastExceptionClass.ts";
import { DecimalFormatClass } from "../compiler/java/runtime/system/javalang/DecimalFormatClass.ts";
import { EnumClass } from "../compiler/java/runtime/system/javalang/EnumClass.ts";
import { ExceptionClass } from "../compiler/java/runtime/system/javalang/ExceptionClass.ts";
import { IllegalMonitorStateExceptionClass } from "../compiler/java/runtime/system/javalang/IllegalMonitorSateExceptionClass.ts";
import { IndexOutOfBoundsExceptionClass } from "../compiler/java/runtime/system/javalang/IndexOutOfBoundsExceptionClass.ts";
import { MathClass } from "../compiler/java/runtime/system/javalang/MathClass.ts";
import { NullPointerExceptionClass } from "../compiler/java/runtime/system/javalang/NullPointerExceptionClass.ts";
import {
  ObjectClass,
  StringClass,
} from "../compiler/java/runtime/system/javalang/ObjectClassStringClass";
import { OptionalClass } from "../compiler/java/runtime/system/javalang/OptionalClass.ts";
import { PrimitiveStringClass } from "../compiler/java/runtime/system/javalang/PrimitiveStringClass.ts";
import { RandomClass } from "../compiler/java/runtime/system/javalang/RandomClass.ts";
import { RuntimeExceptionClass } from "../compiler/java/runtime/system/javalang/RuntimeException.ts";
import {
  PrintStreamClass,
  SystemClass,
} from "../compiler/java/runtime/system/javalang/SystemClass.ts";
import { ThrowableClass } from "../compiler/java/runtime/system/javalang/ThrowableClass.ts";
import { BooleanPrimitiveType } from "../compiler/java/runtime/system/primitiveTypes/BooleanPrimitiveType";
import { BytePrimitiveType } from "../compiler/java/runtime/system/primitiveTypes/BytePrimitiveType";
import { CharPrimitiveType } from "../compiler/java/runtime/system/primitiveTypes/CharPrimitiveType";
import { DoublePrimitiveType } from "../compiler/java/runtime/system/primitiveTypes/DoublePrimitiveType";
import { FloatPrimitiveType } from "../compiler/java/runtime/system/primitiveTypes/FloatPrimitiveType";
import { IntPrimitiveType } from "../compiler/java/runtime/system/primitiveTypes/IntPrimitiveType";
import { LongPrimitiveType } from "../compiler/java/runtime/system/primitiveTypes/LongPrimitiveType";
import { NullType } from "../compiler/java/runtime/system/primitiveTypes/NullType.ts";
import { ShortPrimitiveType } from "../compiler/java/runtime/system/primitiveTypes/ShortPrimitiveType.ts";
import { StringPrimitiveType } from "../compiler/java/runtime/system/primitiveTypes/StringPrimitiveType.ts";
import { VoidPrimitiveType } from "../compiler/java/runtime/system/primitiveTypes/VoidPrimitiveType";
import { BooleanClass } from "../compiler/java/runtime/system/primitiveTypes/wrappers/BooleanClass.ts";
import { CharacterClass } from "../compiler/java/runtime/system/primitiveTypes/wrappers/CharacterClass.ts";
import { DoubleClass } from "../compiler/java/runtime/system/primitiveTypes/wrappers/DoubleClass.ts";
import { FloatClass } from "../compiler/java/runtime/system/primitiveTypes/wrappers/FloatClass.ts";
import { IntegerClass } from "../compiler/java/runtime/system/primitiveTypes/wrappers/IntegerClass";
import { LongClass } from "../compiler/java/runtime/system/primitiveTypes/wrappers/LongClass.ts";
import { NumberClass } from "../compiler/java/runtime/system/primitiveTypes/wrappers/NumberClass";
import { ShortClass } from "../compiler/java/runtime/system/primitiveTypes/wrappers/ShortClass.ts";
import { ClassClass } from "../compiler/java/runtime/system/ClassClass.ts";
import { CopyOnWriteArrayListClass } from "../compiler/java/runtime/system/collections/CopyOnWriteArrayListClass.ts";
import { StreamInterface } from "../compiler/java/runtime/system/collections/StreamInterface.ts";
import { SystemStreamClass } from "../compiler/java/runtime/system/collections/SystemStreamClass.ts";
import { PredicateInterface } from "../compiler/java/runtime/system/functional/PredicateInterface.ts";
import { IllegalArgumentExceptionClass } from "../compiler/java/runtime/system/javalang/IllegalArgumentException.ts";
import { IllegalStateExceptionClass } from "../compiler/java/runtime/system/javalang/IllegalStateException.ts";
import { ArraysClass } from "../compiler/java/runtime/system/collections/ArraysClass.ts";
import { CloneableInterface } from "../compiler/java/runtime/system/javalang/CloneableInterface.ts";
import { CloneNotSupportedExceptionClass } from "../compiler/java/runtime/system/javalang/CloneNotSupportedExceptionClass.ts";
import { NoSuchElementExceptionClass } from "../compiler/java/runtime/system/javalang/NoSuchElementException.ts";
import { UnsupportedOperationExceptionClass } from "../compiler/java/runtime/system/javalang/UnsupportedOperationException.ts";
// Keep only the output stream. In particular, student programs cannot exit
// the driver loop or access the host clock.
class OutputSystem extends ObjectClass {
  static out = new PrintStreamClass();
  static __javaDeclarations = SystemClass.__javaDeclarations.filter(
    (entry) =>
      entry.type === "declaration" ||
      entry.signature === "static PrintStream out",
  );
}

export class SystemModule extends JavaLibraryModule {
  public primitiveStringClass: Klass & LibraryKlassType = PrimitiveStringClass;

  constructor() {
    super();
    this.types.push(
      new BooleanPrimitiveType(this),
      new CharPrimitiveType(this),
      new BytePrimitiveType(this),
      new ShortPrimitiveType(this),
      new IntPrimitiveType(this),
      new LongPrimitiveType(this),
      new FloatPrimitiveType(this),
      new DoublePrimitiveType(this),
      new StringPrimitiveType(this),
      new VoidPrimitiveType(this),
      new NullType(this),
    );

    this.classesInterfacesEnums.push(
      ComparableInterface,
      ComparatorInterface,

      ClassClass,
      ObjectClass,
      StringClass,
      EnumClass,

      CloneableInterface,

      PrintStreamClass,
      OutputSystem,

      // Functional
      ConsumerInterface,
      BiConsumerInterface,
      FunctionInterface,
      PredicateInterface,

      NumberClass,
      IntegerClass,
      LongClass,
      FloatClass,
      DoubleClass,
      ShortClass,
      BooleanClass,
      CharacterClass, // boxed primitive types

      OptionalClass,

      MathClass,
      RandomClass,
      DecimalFormatClass,
      ThrowableClass,
      ExceptionClass,
      RuntimeExceptionClass,
      IllegalArgumentExceptionClass,
      ArithmeticExceptionClass,
      NullPointerExceptionClass,
      ClassCastExceptionClass,
      IndexOutOfBoundsExceptionClass,
      IllegalMonitorStateExceptionClass,
      EmptyStackExceptionClass,
      IllegalStateExceptionClass,
      CloneNotSupportedExceptionClass,
      NoSuchElementExceptionClass,
      UnsupportedOperationExceptionClass,

      // Collections
      IteratorInterface,
      IterableInterface,
      CollectionInterface,
      ListInterface,
      ArrayListClass,
      CopyOnWriteArrayListClass,

      CollectionsClass,
      QueueInterface,
      DequeInterface,
      LinkedListClass,
      SetInterface,
      MapInterface,
      HashMapClass,
      HashSetClass,
      VectorClass,
      StackClass,
      StreamInterface,
      SystemStreamClass,
      ArraysClass,
    );
  }

  getMainProgram(): Program | undefined {
    return undefined;
  }

  isReplModule(): boolean {
    return false;
  }

  getCodeFragments(): CodeFragment[] {
    return [];
  }
}
