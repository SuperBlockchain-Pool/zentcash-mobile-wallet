// Copyright (C) 2021, Zent Cash Foundation
//
// Please see the included LICENSE file for more information.

import React from 'react';

import AntDesign from 'react-native-vector-icons/AntDesign';
import SimpleLineIcons from 'react-native-vector-icons/SimpleLineIcons';

import QRCodeScanner from 'react-native-qrcode-scanner';

import { HeaderButtons, HeaderButton, Item } from 'react-navigation-header-buttons';

import { HeaderBackButton, StackActions } from 'react-navigation';

import {
    validateAddresses, WalletErrorCode, validatePaymentID,
} from 'turtlecoin-wallet-backend';

import {
    View, Text, TouchableWithoutFeedback, FlatList, Platform, ScrollView,
} from 'react-native';

import { Input, Button } from 'react-native-elements';

import Config from './Config';
import ListItem from './ListItem';
import List from './ListContainer';

import { Styles } from './Styles';
import { Globals } from './Globals';
import { Hr, BottomButton } from './SharedComponents';
import { toAtomic, fromAtomic } from './Fee';

import {
    getArrivalTime, navigateWithDisabledBack, toastPopUp, handleURI,
    validAmount,
} from './Utilities';

/* ConfirmScreen y SendTransactionScreen viven en sus propios ficheros.
 * Se re-exportan aquí para mantener compatibilidad con imports externos. */
export { ConfirmScreen } from './ConfirmScreen';
export { SendTransactionScreen } from './SendTransactionScreen';

/* ------------------------------------------------------------------ */
/*  CrossButton                                                         */
/* ------------------------------------------------------------------ */

const CrossIcon = passMeFurther => (
    <HeaderButton {...passMeFurther} IconComponent={AntDesign} iconSize={23} color='red'/>
);

class CrossButton extends React.Component {
    render() {
        return (
            <HeaderButtons HeaderButtonComponent={CrossIcon}>
                <Item
                    title=''
                    iconName='close'
                    onPress={() => {
                        this.props.navigation.dispatch(StackActions.popToTop());
                        this.props.navigation.navigate('Main');
                    }}
                    buttonWrapperStyle={{ marginRight: 10 }}
                />
            </HeaderButtons>
        );
    }
}

/* ------------------------------------------------------------------ */
/*  QrScannerScreen                                                     */
/* ------------------------------------------------------------------ */

export class QrScannerScreen extends React.Component {
    render() {
        return (
            <View style={{ flex: 1, backgroundColor: this.props.screenProps.theme.backgroundColour }}>
                <QRCodeScanner
                    onRead={(code) => {
                        this.props.navigation.goBack();
                        this.props.navigation.state.params.setAddress(code.data);
                    }}
                    cameraProps={{ captureAudio: false }}
                />
            </View>
        );
    }
}

/* ------------------------------------------------------------------ */
/*  AmountInput (componente interno)                                    */
/* ------------------------------------------------------------------ */

class AmountInput extends React.Component {
    render() {
        return (
            <Input
                containerStyle={{
                    width: '90%',
                    marginLeft: 20,
                    marginBottom: this.props.marginBottom || 0,
                }}
                inputContainerStyle={{
                    borderColor: this.props.screenProps.theme.notVeryVisibleColour,
                    borderWidth: 1,
                    borderRadius: 2,
                }}
                label={this.props.label}
                labelStyle={{
                    marginBottom: 5,
                    marginRight: 2,
                    color: this.props.screenProps.theme.slightlyMoreVisibleColour,
                }}
                rightIcon={
                    <Text style={{
                        fontSize: this.props.fontSize || 30,
                        marginRight: 10,
                        color: this.props.screenProps.theme.primaryColour,
                    }}>
                        {Config.ticker}
                    </Text>
                }
                keyboardType='number-pad'
                inputStyle={{
                    color: this.props.screenProps.theme.primaryColour,
                    fontSize: this.props.fontSize || 30,
                    marginLeft: 5,
                }}
                errorMessage={this.props.errorMessage}
                value={this.props.value}
                onChangeText={(text) => this.props.onChangeText(text)}
            />
        );
    }
}

/* ------------------------------------------------------------------ */
/*  TransferScreen – pantalla de amount                                 */
/* ------------------------------------------------------------------ */

export class TransferScreen extends React.Component {
    static navigationOptions = ({ navigation }) => ({
        title: '',
        headerRight: (
            <CrossButton navigation={navigation}/>
        ),
    });

    constructor(props) {
        super(props);

        this.state = {
            errMsg: '',
            continueEnabled: false,
            sendAll: false,
            amountFontSize: 30,
            unlockedBalance: 0,
            lockedBalance: 0,
            unlockedBalanceHuman: 0,
            amount: '',
        };
    }

    async componentDidMount() {
        const [unlockedBalance, lockedBalance] = await Globals.wallet.getBalance();
        this.setState({
            unlockedBalance,
            lockedBalance,
            unlockedBalanceHuman: fromAtomic(unlockedBalance),
        });
        this.interval = setInterval(() => this.tick(), 10000);
    }

    async tick() {
        const [unlockedBalance, lockedBalance] = await Globals.wallet.getBalance();
        this.setState({
            unlockedBalance,
            lockedBalance,
            unlockedBalanceHuman: fromAtomic(unlockedBalance),
        });
    }

    componentWillUnmount() {
        clearInterval(this.interval);
    }

    checkErrors(amount) {
        if (this.state.sendAll) {
            if (this.state.unlockedBalance > 1) {
                this.setState({ continueEnabled: true, amountAtomic: this.state.unlockedBalance, errMsg: '' });
            } else {
                this.setState({ continueEnabled: false, errMsg: 'Not enough funds available!' });
            }
        } else {
            const [valid, error] = validAmount(amount, this.state.unlockedBalance);
            this.setState({ continueEnabled: valid, errMsg: error });
        }
    }

    render() {
        const theme = this.props.screenProps.theme;

        return (
            <View style={{ backgroundColor: theme.backgroundColour, flex: 1 }}>
                <View style={{
                    alignItems: 'flex-start',
                    justifyContent: 'flex-start',
                    flex: 1,
                    marginTop: 60,
                    backgroundColor: theme.backgroundColour,
                }}>
                    <Text style={{
                        color: theme.primaryColour,
                        fontSize: 25,
                        marginBottom: 40,
                        marginLeft: 30,
                    }}>
                        How much {Config.coinName} do you want to send?
                    </Text>

                    <AmountInput
                        label='Recipient gets'
                        value={this.state.amount}
                        fontSize={this.state.amountFontSize}
                        onChangeText={(text) => {
                            this.setState({
                                amount: text,
                                amountAtomic: toAtomic(text),
                                sendAll: false,
                                amountFontSize: 30,
                            }, () => this.checkErrors(this.state.amount));
                        }}
                        errorMessage={this.state.errMsg}
                        {...this.props}
                    />

                    <View style={{ marginLeft: '70%' }}>
                        <Button
                            title="Send Max"
                            onPress={() => {
                                this.setState({
                                    sendAll: true,
                                    amount: 'Entire Balance Minus Fees',
                                    amountFontSize: 20,
                                }, () => this.checkErrors(this.state.unlockedBalanceHuman));
                            }}
                            titleStyle={{
                                color: theme.primaryColour,
                                textDecorationLine: 'underline',
                            }}
                            type="clear"
                        />
                    </View>

                    <Text style={{
                        color: theme.primaryColour,
                        fontSize: 18,
                        marginLeft: 30,
                        marginTop: 20,
                    }}>
                        Should arrive in {getArrivalTime()}
                    </Text>

                    <BottomButton
                        title="Continue"
                        onPress={() => {
                            this.props.navigation.navigate('Confirm', {
                                payee:     this.props.navigation.state.params.payee,
                                sendAll:   this.state.sendAll,
                                amount:    this.state.amountAtomic,
                                rootRoute: 'ChoosePayee',
                            });
                        }}
                        disabled={!this.state.continueEnabled}
                        {...this.props}
                    />
                </View>
            </View>
        );
    }
}

/* ------------------------------------------------------------------ */
/*  AddressBook + ExistingPayees (internas a ChoosePayeeScreen)         */
/* ------------------------------------------------------------------ */

class AddressBook extends React.Component {
    constructor(props) {
        super(props);

        this.state = { payees: Globals.payees, index: 0 };

        Globals.updatePayeeFunctions.push(() => {
            this.setState(prevState => ({
                payees: Globals.payees,
                index: prevState.index + 1,
            }));
        });
    }

    render() {
        return (
            <List style={{
                marginBottom: 20,
                backgroundColor: this.props.screenProps.theme.backgroundColour,
            }}>
                <ScrollView>
                    <FlatList
                        extraData={this.state.index}
                        data={this.state.payees}
                        keyExtractor={item => item.nickname}
                        renderItem={({ item }) => (
                            <ListItem
                                title={item.nickname}
                                subtitle={item.address.substr(0, 15) + '...'}
                                subtitleStyle={{
                                    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
                                }}
                                leftIcon={
                                    <View style={{
                                        width: 50,
                                        height: 50,
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        backgroundColor: this.props.screenProps.theme.iconColour,
                                        borderRadius: 45,
                                    }}>
                                        <Text style={[Styles.centeredText, {
                                            fontSize: 30,
                                            color: this.props.screenProps.theme.primaryColour,
                                        }]}>
                                            {item.nickname[0].toUpperCase()}
                                        </Text>
                                    </View>
                                }
                                titleStyle={{ color: this.props.screenProps.theme.slightlyMoreVisibleColour }}
                                subtitleStyle={{ color: this.props.screenProps.theme.slightlyMoreVisibleColour }}
                                onPress={() => {
                                    this.props.navigation.navigate('Transfer', { payee: item });
                                }}
                            />
                        )}
                    />
                </ScrollView>
            </List>
        );
    }
}

class ExistingPayees extends React.Component {
    render() {
        const noPayeesComponent = (
            <View>
                <Hr/>
                <Text style={{
                    color: this.props.screenProps.theme.primaryColour,
                    marginTop: 10,
                    fontSize: 16,
                }}>
                    Your address book is empty! Add a new recipient above to populate it.
                </Text>
            </View>
        );

        return (
            <View style={{ width: '90%', maxHeight: '70%' }}>
                <View>
                    <Text style={{
                        color: this.props.screenProps.theme.primaryColour,
                        marginTop: 40,
                    }}>
                        Address Book
                    </Text>
                    {Globals.payees.length > 0
                        ? <AddressBook {...this.props}/>
                        : noPayeesComponent
                    }
                </View>
            </View>
        );
    }
}

/* ------------------------------------------------------------------ */
/*  NewPayeeScreen                                                      */
/* ------------------------------------------------------------------ */

export class NewPayeeScreen extends React.Component {
    static navigationOptions = ({ navigation }) => ({
        headerRight: (
            <CrossButton navigation={navigation}/>
        ),
    });

    constructor(props) {
        super(props);

        const address   = this.props.navigation.getParam('address',   '');
        const paymentID = this.props.navigation.getParam('paymentID', '');

        this.state = {
            nickname: '',
            address,
            paymentID,
            paymentIDEnabled: address.length !== Config.integratedAddressLength,
            addressError: '',
            paymentIDError: '',
            nicknameError: '',
        };
    }

    async validAddress(address) {
        let errorMessage = '';
        if (address === '' || address === undefined || address === null) return [false, errorMessage];

        if (address.length === Config.integratedAddressLength) {
            await this.setState({ paymentID: '', paymentIDEnabled: false });
        } else {
            this.setState({ paymentIDEnabled: true });
        }

        const result = await validateAddresses([address], true, Config);
        if (result.errorCode !== WalletErrorCode.SUCCESS) {
            errorMessage = result.toString();
            return [false, errorMessage];
        }
        return [true, errorMessage];
    }

    validPaymentID(paymentID) {
        let errorMessage = '';
        if (paymentID === '') return [true, errorMessage];
        if (paymentID === undefined || paymentID === null) return [false, errorMessage];

        const result = validatePaymentID(paymentID);
        if (result.errorCode !== WalletErrorCode.SUCCESS) {
            errorMessage = result.toString();
            return [false, errorMessage];
        }
        return [true, errorMessage];
    }

    validNickname(nickname) {
        let errorMessage = '';
        if (!nickname) return [false, errorMessage];
        if (Globals.payees.some((p) => p.nickname === nickname)) {
            errorMessage = `A payee with the name ${nickname} already exists.`;
            return [false, errorMessage];
        }
        return [true, errorMessage];
    }

    checkErrors() {
        (async () => {
            const [addressValid,   addressError]   = await this.validAddress(this.state.address);
            const [paymentIDValid, paymentIDError] = this.validPaymentID(this.state.paymentID);
            const [nicknameValid,  nicknameError]  = this.validNickname(this.state.nickname);

            this.setState({
                continueEnabled: addressValid && paymentIDValid && nicknameValid,
                addressError,
                paymentIDError,
                nicknameError,
            });
        })();
    }

    render() {
        const theme = this.props.screenProps.theme;

        return (
            <View style={{ backgroundColor: theme.backgroundColour, flex: 1 }}>
                <View style={{
                    alignItems: 'flex-start',
                    justifyContent: 'flex-start',
                    flex: 1,
                    marginTop: 60,
                }}>
                    <Text style={{ color: theme.primaryColour, fontSize: 25, marginBottom: 40, marginLeft: 30 }}>
                        New Payee
                    </Text>

                    <Input
                        containerStyle={{ width: '90%', marginLeft: 20, marginBottom: 30 }}
                        inputContainerStyle={{
                            borderColor: theme.notVeryVisibleColour,
                            borderWidth: 1,
                            borderRadius: 2,
                        }}
                        label='Name of recipient'
                        labelStyle={{ marginBottom: 5, marginRight: 2, color: theme.slightlyMoreVisibleColour }}
                        inputStyle={{ color: theme.primaryColour, fontSize: 30, marginLeft: 5 }}
                        value={this.state.nickname}
                        onChangeText={(text) => this.setState({ nickname: text }, () => this.checkErrors())}
                        errorMessage={this.state.nicknameError}
                    />

                    <Input
                        containerStyle={{ width: '90%', marginLeft: 20 }}
                        inputContainerStyle={{
                            borderColor: theme.notVeryVisibleColour,
                            borderWidth: 1,
                            borderRadius: 2,
                        }}
                        maxLength={Config.integratedAddressLength}
                        label={"Recipient's address"}
                        labelStyle={{ marginBottom: 5, marginRight: 2, color: theme.slightlyMoreVisibleColour }}
                        inputStyle={{ color: theme.primaryColour, fontSize: 15, marginLeft: 5 }}
                        value={this.state.address}
                        onChangeText={(text) => this.setState({ address: text }, () => this.checkErrors())}
                        errorMessage={this.state.addressError}
                    />

                    <View style={{ marginLeft: '63%' }}>
                        <Button
                            title='Scan QR Code'
                            onPress={() => {
                                const func = (data) => {
                                    if (data.startsWith(Config.uriPrefix)) {
                                        handleURI(data, this.props.navigation);
                                    } else {
                                        this.setState({ address: data }, () => this.checkErrors());
                                    }
                                };
                                this.props.navigation.navigate('QrScanner', { setAddress: func });
                            }}
                            titleStyle={{ color: theme.primaryColour, textDecorationLine: 'underline' }}
                            type="clear"
                        />
                    </View>

                    <Input
                        containerStyle={{ width: '90%', marginLeft: 20 }}
                        inputContainerStyle={{
                            borderColor: theme.notVeryVisibleColour,
                            borderWidth: 1,
                            borderRadius: 2,
                        }}
                        maxLength={64}
                        label={"Recipient's Payment ID (optional)"}
                        labelStyle={{ marginBottom: 5, marginRight: 2, color: theme.slightlyMoreVisibleColour }}
                        inputStyle={{
                            color: theme.primaryColour,
                            fontSize: 15,
                            marginLeft: this.state.paymentIDEnabled ? 5 : 0,
                            backgroundColor: this.state.paymentIDEnabled
                                ? theme.backgroundColour
                                : theme.disabledColour,
                        }}
                        value={this.state.paymentID}
                        onChangeText={(text) => this.setState({ paymentID: text }, () => this.checkErrors())}
                        editable={this.state.paymentIDEnabled}
                        errorMessage={this.state.paymentIDError}
                    />

                    <BottomButton
                        title="Continue"
                        onPress={() => {
                            const payee = {
                                nickname:  this.state.nickname,
                                address:   this.state.address,
                                paymentID: this.state.paymentID,
                            };

                            Globals.addPayee(payee);

                            const finishFunction = this.props.navigation.getParam('finishFunction', undefined);
                            if (finishFunction) {
                                finishFunction();
                            } else {
                                const amount = this.props.navigation.getParam('amount', undefined);
                                if (amount) {
                                    this.props.navigation.navigate('Confirm', { payee, amount, rootRoute: 'ChoosePayee' });
                                } else {
                                    this.props.navigation.navigate('Transfer', { payee });
                                }
                            }
                        }}
                        disabled={!this.state.continueEnabled}
                        {...this.props}
                    />
                </View>
            </View>
        );
    }
}

/* ------------------------------------------------------------------ */
/*  ChoosePayeeScreen                                                   */
/* ------------------------------------------------------------------ */

export class ChoosePayeeScreen extends React.Component {
    static navigationOptions = ({ navigation, screenProps }) => ({
        headerLeft: (
            <HeaderBackButton
                tintColor={screenProps.theme.primaryColour}
                onPress={() => navigation.navigate('Main')}
            />
        ),
        headerRight: (
            <CrossButton navigation={navigation}/>
        ),
    });

    render() {
        const theme = this.props.screenProps.theme;

        return (
            <View style={{ backgroundColor: theme.backgroundColour, flex: 1 }}>
                <View style={{
                    alignItems: 'flex-start',
                    justifyContent: 'flex-start',
                    marginLeft: 30,
                    marginTop: 60,
                    marginRight: 10,
                }}>
                    <Text style={{ color: theme.primaryColour, fontSize: 25, marginBottom: 30 }}>
                        Who are you sending to?
                    </Text>
                </View>

                <View style={{ marginLeft: 22, alignItems: 'flex-start' }}>
                    <Button
                        title='Scan QR Code'
                        onPress={() => {
                            const func = (data) => handleURI(data, this.props.navigation);
                            this.props.navigation.navigate('QrScanner', { setAddress: func });
                        }}
                        titleStyle={{ color: theme.primaryColour, textDecorationLine: 'underline' }}
                        type="clear"
                    />
                </View>

                <View style={{
                    alignItems: 'flex-start',
                    justifyContent: 'flex-start',
                    marginLeft: 30,
                    marginRight: 10,
                }}>
                    <Hr/>

                    <TouchableWithoutFeedback
                        onPress={() => this.props.navigation.navigate('NewPayee')}
                    >
                        <View style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'center',
                            marginTop: 10,
                        }}>
                            <View style={{
                                height: 37,
                                width: 37,
                                borderWidth: 1,
                                borderColor: theme.notVeryVisibleColour,
                                borderRadius: 45,
                                alignItems: 'center',
                                justifyContent: 'center',
                            }}>
                                <SimpleLineIcons
                                    name='user-follow'
                                    size={24}
                                    color={theme.slightlyMoreVisibleColour}
                                    padding={5}
                                />
                            </View>
                            <Text style={{ marginLeft: 15, color: theme.primaryColour, fontSize: 16 }}>
                                Add a new recipient
                            </Text>
                        </View>
                    </TouchableWithoutFeedback>

                    <Hr/>
                    <ExistingPayees {...this.props}/>
                </View>
            </View>
        );
    }
}
